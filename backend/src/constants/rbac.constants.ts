export const ADMIN_SUB_ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  OPERATIONS_ADMIN: 'OPERATIONS_ADMIN',
  CATALOG_ADMIN: 'CATALOG_ADMIN',
  CONTENT_MODERATOR: 'CONTENT_MODERATOR',
} as const;

export type AdminSubRole = (typeof ADMIN_SUB_ROLES)[keyof typeof ADMIN_SUB_ROLES];

export const ADMIN_PERMISSIONS = [
  'dashboard:view',
  'users:view',
  'users:suspend',
  'users:modify_role',
  'products:view',
  'products:create',
  'products:edit',
  'products:archive',
  'variants:manage',
  'inventory:view',
  'inventory:adjust',
  'orders:view',
  'orders:update_status',
  'coupons:view',
  'coupons:manage',
  'refunds:create',
  'reviews:moderate',
  'audit:view',
  'reconciliation:trigger',
  'admin_profiles:manage',
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const PERMISSION_MAP: Record<AdminSubRole, AdminPermission[]> = {
  SUPER_ADMIN: [...ADMIN_PERMISSIONS],
  OPERATIONS_ADMIN: [
    'dashboard:view',
    'users:view',
    'users:suspend',
    'products:view',
    'inventory:view',
    'inventory:adjust',
    'orders:view',
    'orders:update_status',
    'refunds:create',
    'reconciliation:trigger',
  ],
  CATALOG_ADMIN: [
    'dashboard:view',
    'products:view',
    'products:create',
    'products:edit',
    'products:archive',
    'variants:manage',
    'inventory:view',
    'inventory:adjust',
  ],
  CONTENT_MODERATOR: ['dashboard:view', 'reviews:moderate'],
};
