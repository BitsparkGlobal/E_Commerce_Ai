import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { type AuthenticatedUser, CurrentUser, Roles } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../auth/guards/auth.guards';
import { AuraApprovalService } from './aura-approval.service';
import { AuraToolRegistryService } from './aura-tool-registry.service';
import { AuraService } from './aura.service';

@ApiTags('AURA Intelligence OS (M24)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('aura')
export class AuraController {
  constructor(
    private readonly aura: AuraService,
    private readonly tools: AuraToolRegistryService,
    private readonly approvals: AuraApprovalService,
  ) {}

  @Get('status')
  status(@CurrentUser() user: AuthenticatedUser) {
    return this.aura.getStatus(user);
  }

  @Get('briefing')
  briefing(@CurrentUser() user: AuthenticatedUser) {
    return this.aura.getBusinessSummary(user);
  }

  @Post('orchestrate')
  orchestrate(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      prompt: string;
      currentRoute?: string;
      activeFilters?: Record<string, unknown>;
      privacyMode?: boolean;
    },
  ) {
    return this.aura.orchestrate(user, body);
  }

  @Get('tools')
  listTools() {
    return { items: this.tools.listAll() };
  }

  @Get('agents')
  listAgents() {
    return this.aura.listAgents();
  }

  @Patch('agents/:agentId')
  toggleAgent(@Param('agentId') agentId: string, @Body() body: { enabled: boolean }) {
    return this.aura.toggleAgent(agentId, Boolean(body.enabled));
  }

  @Get('knowledge/documents')
  listDocuments(@CurrentUser() user: AuthenticatedUser) {
    return this.aura.listDocuments(user);
  }

  @Post('knowledge/ingest')
  ingestDocument(@CurrentUser() user: AuthenticatedUser, @Body() body: Record<string, unknown>) {
    return this.aura.ingestDocument(user, body);
  }

  @Post('knowledge/search')
  searchKnowledge(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { query: string; top_k?: number },
  ) {
    return this.aura.searchKnowledge(user, body);
  }

  @Delete('knowledge/documents/:documentId')
  deleteDocument(@CurrentUser() user: AuthenticatedUser, @Param('documentId') documentId: string) {
    return this.aura.deleteDocument(user, documentId);
  }

  @Get('resources')
  resources() {
    return this.aura.getResources();
  }

  @Get('models')
  models() {
    return this.aura.getModels();
  }

  @Get('voice/capabilities')
  voiceCapabilities() {
    return this.aura.getVoiceCapabilities();
  }

  @Get('approvals')
  listApprovals(@CurrentUser() user: AuthenticatedUser) {
    return { items: this.approvals.listApprovals(user.organizationId) };
  }

  @Post('approvals/:id/decide')
  decideApproval(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { decision: 'APPROVE' | 'REJECT' | 'CANCEL'; expectedDigest?: string; note?: string },
  ) {
    return this.approvals.decideApproval(
      user.organizationId,
      user.id,
      id,
      body.decision,
      body.expectedDigest,
      body.note,
    );
  }

  @Get('activity')
  activity(@CurrentUser() user: AuthenticatedUser) {
    return { items: this.approvals.listAudit(user.organizationId) };
  }

  @Get('memory')
  memory(@CurrentUser() user: AuthenticatedUser) {
    return { items: this.approvals.listMemory(user.organizationId, user.id) };
  }

  @Post('memory')
  saveMemory(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { key: string; value: string; scope?: 'USER_PREFERENCE' | 'SESSION_CONTEXT' },
  ) {
    return this.approvals.upsertMemory(
      user.organizationId,
      user.id,
      body.key,
      body.value,
      body.scope,
    );
  }

  @Delete('memory/:id')
  deleteMemory(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return { deleted: this.approvals.deleteMemory(user.organizationId, user.id, id) };
  }
}
