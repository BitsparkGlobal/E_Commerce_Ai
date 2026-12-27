import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
  Body,
} from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../../auth/guards/auth.guards';
import { LocalStorageService } from '../services/local-storage.service';
import { MediaService } from '../services/media.service';

const MIME_BY_EXT: Record<string, string> = {
  webp: 'image/webp',
  avif: 'image/avif',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

@ApiTags('Local Media Storage & Sharp Pipeline')
@Controller()
export class MediaController {
  constructor(
    private readonly media: MediaService,
    private readonly storage: LocalStorageService,
  ) {}

  @Post('admin/media/upload')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Streaming local upload -> SHA-256 dedup -> Sharp 5-size WebP derivatives' })
  async upload(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: FastifyRequest,
    @Query('bucket') bucket?: string,
    @Query('productId') productId?: string,
    @Query('altText') altText?: string,
  ) {
    const file = await (req as unknown as { file: () => Promise<{ file: NodeJS.ReadableStream; filename: string; mimetype: string } | undefined> }).file();
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    return this.media.uploadImage({
      user,
      stream: file.file as unknown as import('node:stream').Readable,
      filename: file.filename,
      mimeType: file.mimetype,
      bucket,
      productId,
      altText,
    });
  }

  @Get('admin/media')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  list(@CurrentUser() user: AuthenticatedUser, @Query('limit') limit?: string) {
    return this.media.listAssets(user, limit ? Number(limit) : 60);
  }

  @Get('admin/media/storage-stats')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  storageStats(@CurrentUser() user: AuthenticatedUser) {
    return this.media.getStorageStats(user);
  }

  @Post('admin/media/cleanup/dry-run')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  cleanupDryRun() {
    return this.media.dryRunCleanup();
  }

  @Post('admin/media/products/:productId/reorder')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  reorder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId') productId: string,
    @Body() body: { assetIds: string[] },
  ) {
    return this.media.reorderProductMedia(user, productId, body.assetIds ?? []);
  }

  @Delete('admin/media/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.media.deleteAsset(user, id);
  }

  /**
   * Public derivative delivery endpoint (immutable cached WebP/AVIF).
   * Strictly confined to storage/uploads/ — NEVER serves private originals or temp files.
   */
  @Get('media/public/*')
  async servePublic(@Req() req: FastifyRequest, @Res() reply: FastifyReply) {
    const rawUrl = req.url.split('?')[0];
    const prefix = '/api/v1/media/public/';
    const relSuffix = rawUrl.startsWith(prefix) ? rawUrl.slice(prefix.length) : '';
    if (!relSuffix || relSuffix.includes('..') || relSuffix.includes('\0')) {
      throw new NotFoundException('Media file not found');
    }

    const storageRel = `uploads/${relSuffix}`;
    const exists = await this.storage.exists(storageRel);
    if (!exists) {
      throw new NotFoundException('Media file not found');
    }

    const ext = storageRel.split('.').pop()?.toLowerCase() ?? 'webp';
    const fileStat = await this.storage.getFileStat(storageRel);
    const etag = `"${fileStat.size}-${Math.round(fileStat.mtimeMs)}"`;

    if (req.headers['if-none-match'] === etag) {
      reply.code(304).send();
      return;
    }

    reply
      .header('Content-Type', MIME_BY_EXT[ext] ?? 'application/octet-stream')
      .header('Content-Length', fileStat.size)
      .header('ETag', etag)
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .header('X-Content-Type-Options', 'nosniff')
      .send(this.storage.openReadStream(storageRel));
  }
}
