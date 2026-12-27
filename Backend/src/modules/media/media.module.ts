import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MediaController } from './controllers/media.controller';
import { ImageProcessingService } from './services/image-processing.service';
import { LocalStorageService } from './services/local-storage.service';
import { MediaService } from './services/media.service';

@Module({
  imports: [AuthModule],
  controllers: [MediaController],
  providers: [LocalStorageService, ImageProcessingService, MediaService],
  exports: [LocalStorageService, MediaService],
})
export class MediaModule {}
