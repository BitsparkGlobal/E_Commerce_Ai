export const adminQueryKeys = {
  all: ['admin'] as const,
  bootstrap: () => [...adminQueryKeys.all, 'bootstrap'] as const,
  preferences: () => [...adminQueryKeys.all, 'preferences'] as const,
  favorites: () => [...adminQueryKeys.all, 'favorites'] as const,
  recent: () => [...adminQueryKeys.all, 'recent'] as const,
  stores: () => [...adminQueryKeys.all, 'stores'] as const,
  notifications: (filter: string = 'all') => [...adminQueryKeys.all, 'notifications', filter] as const,
  unreadCount: () => [...adminQueryKeys.all, 'notifications', 'unread-count'] as const,
  savedViews: (moduleId?: string) => [...adminQueryKeys.all, 'saved-views', moduleId ?? 'all'] as const,
};
