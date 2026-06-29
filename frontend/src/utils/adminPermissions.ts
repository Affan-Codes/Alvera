import type { AdminSubRole } from "@/types";

const FRONTEND_PERMISSION_MAP: Record<AdminSubRole, string[]> = {
  SUPER_ADMIN: [
    "dashboard",
    "products",
    "inventory",
    "orders",
    "coupons",
    "users",
    "reviews",
    "audit",
    "reconciliation",
  ],
  OPERATIONS_ADMIN: ["dashboard", "users", "inventory", "orders", "reconciliation"],
  CATALOG_ADMIN: ["dashboard", "products", "inventory"],
  CONTENT_MODERATOR: ["dashboard", "reviews"],
};

export function canAccessSection(
  subRole: AdminSubRole | null | undefined,
  section: string
): boolean {
  if (!subRole) return false;
  return FRONTEND_PERMISSION_MAP[subRole]?.includes(section) ?? false;
}
