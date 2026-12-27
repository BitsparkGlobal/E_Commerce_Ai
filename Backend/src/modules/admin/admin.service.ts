import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { AuthenticatedUser } from '../auth/decorators/auth.decorators';
import type {
  AddFavoriteDto,
  CreateSavedViewDto,
  RecordRecentModuleDto,
  SetActiveStoreDto,
  UpdateAdminPreferencesDto,
  UpdateSavedViewDto,
} from './dto/admin.dto';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensurePreference(user: AuthenticatedUser) {
    return this.prisma.adminPreference.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        organizationId: user.organizationId,
        userId: user.id,
        sidebarMode: 'hidden',
        defaultLandingRoute: '/admin/dashboard',
        tableDensity: 'comfortable',
      },
    });
  }

  async bootstrap(user: AuthenticatedUser) {
    const [organization, stores, preference, favorites, recent, unreadCount] =
      await Promise.all([
        this.prisma.organization.findUnique({
          where: { id: user.organizationId },
          select: {
            id: true,
            name: true,
            slug: true,
            defaultCurrency: true,
            timezone: true,
          },
        }),
        this.prisma.store.findMany({
          where: { organizationId: user.organizationId, isActive: true },
          orderBy: { name: 'asc' },
          include: {
            brand: { select: { id: true, name: true, slug: true, logoUrl: true } },
          },
        }),
        this.ensurePreference(user),
        this.prisma.moduleFavorite.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.recentModule.findMany({
          where: { userId: user.id },
          orderBy: { visitedAt: 'desc' },
          take: 10,
        }),
        this.prisma.notificationRecipient.count({
          where: { userId: user.id, readAt: null },
        }),
      ]);

    const activeStore = preference.activeStoreId
      ? stores.find((s) => s.id === preference.activeStoreId) ?? null
      : null;

    return {
      admin: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        roles: user.roles,
        permissions: user.permissions,
        mfaEnabled: user.mfaEnabled,
      },
      organization,
      stores,
      activeStore,
      preferences: preference,
      favorites: favorites.map((f) => f.moduleId),
      recent,
      unreadNotificationCount: unreadCount,
      features: {
        devShowcase: process.env.NODE_ENV !== 'production',
        aiAssistant: true,
        realtimeNotifications: false,
      },
    };
  }

  async getPreferences(user: AuthenticatedUser) {
    return this.ensurePreference(user);
  }

  async updatePreferences(user: AuthenticatedUser, dto: UpdateAdminPreferencesDto) {
    await this.ensurePreference(user);
    return this.prisma.adminPreference.update({
      where: { userId: user.id },
      data: {
        ...(dto.sidebarMode !== undefined && { sidebarMode: dto.sidebarMode }),
        ...(dto.defaultLandingRoute !== undefined && {
          defaultLandingRoute: dto.defaultLandingRoute,
        }),
        ...(dto.tableDensity !== undefined && { tableDensity: dto.tableDensity }),
        ...(dto.dashboardConfig !== undefined && {
          dashboardConfig: dto.dashboardConfig as any,
        }),
      },
    });
  }

  async getFavorites(user: AuthenticatedUser) {
    const rows = await this.prisma.moduleFavorite.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => r.moduleId);
  }

  async addFavorite(user: AuthenticatedUser, dto: AddFavoriteDto) {
    await this.prisma.moduleFavorite.upsert({
      where: { userId_moduleId: { userId: user.id, moduleId: dto.moduleId } },
      update: {},
      create: { userId: user.id, moduleId: dto.moduleId },
    });
    return this.getFavorites(user);
  }

  async removeFavorite(user: AuthenticatedUser, moduleId: string) {
    await this.prisma.moduleFavorite.deleteMany({
      where: { userId: user.id, moduleId },
    });
    return this.getFavorites(user);
  }

  async getRecent(user: AuthenticatedUser) {
    return this.prisma.recentModule.findMany({
      where: { userId: user.id },
      orderBy: { visitedAt: 'desc' },
      take: 10,
    });
  }

  async recordRecent(user: AuthenticatedUser, dto: RecordRecentModuleDto) {
    await this.prisma.recentModule.upsert({
      where: { userId_moduleId: { userId: user.id, moduleId: dto.moduleId } },
      update: {
        path: dto.path,
        title: dto.title,
        visitedAt: new Date(),
      },
      create: {
        userId: user.id,
        moduleId: dto.moduleId,
        path: dto.path,
        title: dto.title,
      },
    });
    return this.getRecent(user);
  }

  async getStores(user: AuthenticatedUser) {
    const [stores, preference] = await Promise.all([
      this.prisma.store.findMany({
        where: { organizationId: user.organizationId, isActive: true },
        orderBy: { name: 'asc' },
        include: {
          brand: { select: { id: true, name: true, slug: true, logoUrl: true } },
        },
      }),
      this.ensurePreference(user),
    ]);

    return {
      stores,
      activeStoreId: preference.activeStoreId,
    };
  }

  async setActiveStore(user: AuthenticatedUser, dto: SetActiveStoreDto) {
    await this.ensurePreference(user);

    if (dto.storeId) {
      const store = await this.prisma.store.findFirst({
        where: {
          id: dto.storeId,
          organizationId: user.organizationId,
          isActive: true,
        },
      });
      if (!store) {
        throw new ForbiddenException('Store not found or not authorized for this organization');
      }
    }

    const updated = await this.prisma.adminPreference.update({
      where: { userId: user.id },
      data: { activeStoreId: dto.storeId ?? null },
      include: { activeStore: true },
    });

    return {
      activeStoreId: updated.activeStoreId,
      activeStore: updated.activeStore,
    };
  }

  async getNotifications(user: AuthenticatedUser, filter?: 'all' | 'unread' | 'read') {
    const where: Record<string, unknown> = {
      userId: user.id,
      notification: { organizationId: user.organizationId },
    };
    if (filter === 'unread') where.readAt = null;
    if (filter === 'read') where.readAt = { not: null };

    const items = await this.prisma.notificationRecipient.findMany({
      where: where as any,
      include: { notification: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return items.map((item) => ({
      id: item.notification.id,
      recipientId: item.id,
      category: item.notification.category,
      priority: item.notification.priority,
      title: item.notification.title,
      message: item.notification.message,
      actionUrl: item.notification.actionUrl,
      metadata: item.notification.metadata,
      createdAt: item.notification.createdAt,
      readAt: item.readAt,
      isRead: Boolean(item.readAt),
    }));
  }

  async getUnreadNotificationCount(user: AuthenticatedUser) {
    const count = await this.prisma.notificationRecipient.count({
      where: {
        userId: user.id,
        readAt: null,
        notification: { organizationId: user.organizationId },
      },
    });
    return { count };
  }

  async markNotificationRead(user: AuthenticatedUser, notificationId: string) {
    const recipient = await this.prisma.notificationRecipient.findFirst({
      where: { notificationId, userId: user.id },
    });
    if (!recipient) {
      throw new NotFoundException('Notification not found');
    }
    await this.prisma.notificationRecipient.update({
      where: { id: recipient.id },
      data: { readAt: new Date() },
    });
    return this.getUnreadNotificationCount(user);
  }

  async markAllNotificationsRead(user: AuthenticatedUser) {
    await this.prisma.notificationRecipient.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { count: 0 };
  }

  async getSavedViews(user: AuthenticatedUser, moduleId?: string) {
    return this.prisma.savedView.findMany({
      where: {
        organizationId: user.organizationId,
        ...(moduleId ? { moduleId } : {}),
        OR: [{ userId: user.id }, { isShared: true }],
      },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  async createSavedView(user: AuthenticatedUser, dto: CreateSavedViewDto) {
    if (dto.isDefault) {
      await this.prisma.savedView.updateMany({
        where: { userId: user.id, moduleId: dto.moduleId, isDefault: true },
        data: { isDefault: false },
      });
    }
    return this.prisma.savedView.create({
      data: {
        organizationId: user.organizationId,
        userId: user.id,
        moduleId: dto.moduleId,
        name: dto.name,
        description: dto.description,
        config: dto.config as any,
        isDefault: Boolean(dto.isDefault),
        isShared: Boolean(dto.isShared),
      },
    });
  }

  async updateSavedView(user: AuthenticatedUser, id: string, dto: UpdateSavedViewDto) {
    const existing = await this.prisma.savedView.findFirst({
      where: { id, userId: user.id, organizationId: user.organizationId },
    });
    if (!existing) throw new NotFoundException('Saved view not found');

    if (dto.isDefault) {
      await this.prisma.savedView.updateMany({
        where: { userId: user.id, moduleId: existing.moduleId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return this.prisma.savedView.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.config !== undefined && { config: dto.config as any }),
        ...(dto.isDefault !== undefined && { isDefault: dto.isDefault }),
        ...(dto.isShared !== undefined && { isShared: dto.isShared }),
      },
    });
  }

  async deleteSavedView(user: AuthenticatedUser, id: string) {
    const existing = await this.prisma.savedView.findFirst({
      where: { id, userId: user.id, organizationId: user.organizationId },
    });
    if (!existing) throw new NotFoundException('Saved view not found');
    await this.prisma.savedView.delete({ where: { id: existing.id } });
    return { deleted: true, id };
  }
}
