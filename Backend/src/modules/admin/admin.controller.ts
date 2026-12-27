import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../auth/guards/auth.guards';
import { AdminService } from './admin.service';
import {
  AddFavoriteDto,
  CreateSavedViewDto,
  RecordRecentModuleDto,
  SetActiveStoreDto,
  UpdateAdminPreferencesDto,
  UpdateSavedViewDto,
} from './dto/admin.dto';

@ApiTags('Admin Foundation')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('bootstrap')
  @ApiOperation({ summary: 'Bootstrap authorized admin layout state in a single request' })
  bootstrap(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.bootstrap(user);
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Get administrator UI preferences' })
  getPreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getPreferences(user);
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'Update administrator UI preferences' })
  updatePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAdminPreferencesDto,
  ) {
    return this.adminService.updatePreferences(user, dto);
  }

  @Get('favorites')
  @ApiOperation({ summary: 'List favorite module IDs' })
  getFavorites(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getFavorites(user);
  }

  @Post('favorites')
  @ApiOperation({ summary: 'Add a module to favorites' })
  addFavorite(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddFavoriteDto) {
    return this.adminService.addFavorite(user, dto);
  }

  @Delete('favorites/:moduleId')
  @ApiOperation({ summary: 'Remove a module from favorites' })
  removeFavorite(@CurrentUser() user: AuthenticatedUser, @Param('moduleId') moduleId: string) {
    return this.adminService.removeFavorite(user, moduleId);
  }

  @Get('recent')
  @ApiOperation({ summary: 'Get recently visited modules' })
  getRecent(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getRecent(user);
  }

  @Post('recent')
  @ApiOperation({ summary: 'Record a visited module' })
  recordRecent(@CurrentUser() user: AuthenticatedUser, @Body() dto: RecordRecentModuleDto) {
    return this.adminService.recordRecent(user, dto);
  }

  @Get('stores')
  @ApiOperation({ summary: 'List authorized stores for the current organization' })
  getStores(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getStores(user);
  }

  @Patch('active-store')
  @ApiOperation({ summary: 'Switch active store context (validated against organization)' })
  setActiveStore(@CurrentUser() user: AuthenticatedUser, @Body() dto: SetActiveStoreDto) {
    return this.adminService.setActiveStore(user, dto);
  }

  @Get('notifications')
  @ApiOperation({ summary: 'List administrator notifications' })
  getNotifications(
    @CurrentUser() user: AuthenticatedUser,
    @Query('filter') filter?: 'all' | 'unread' | 'read',
  ) {
    return this.adminService.getNotifications(user, filter);
  }

  @Get('notifications/unread-count')
  @ApiOperation({ summary: 'Get unread notification count' })
  getUnreadCount(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getUnreadNotificationCount(user);
  }

  @Patch('notifications/:id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  markRead(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.adminService.markNotificationRead(user, id);
  }

  @Patch('notifications/read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.markAllNotificationsRead(user);
  }

  @Get('saved-views')
  @ApiOperation({ summary: 'List saved table views for current admin or shared views' })
  getSavedViews(
    @CurrentUser() user: AuthenticatedUser,
    @Query('moduleId') moduleId?: string,
  ) {
    return this.adminService.getSavedViews(user, moduleId);
  }

  @Post('saved-views')
  @ApiOperation({ summary: 'Create a saved table view' })
  createSavedView(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSavedViewDto) {
    return this.adminService.createSavedView(user, dto);
  }

  @Patch('saved-views/:id')
  @ApiOperation({ summary: 'Update a saved table view' })
  updateSavedView(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateSavedViewDto,
  ) {
    return this.adminService.updateSavedView(user, id, dto);
  }

  @Delete('saved-views/:id')
  @ApiOperation({ summary: 'Delete a saved table view' })
  deleteSavedView(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.adminService.deleteSavedView(user, id);
  }
}
