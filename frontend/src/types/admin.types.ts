import type {
  ReconciliationAction,
  ReconciliationScope,
} from "@/types/enums";
import type { OrderStatus, UserRole } from "@/types";

export type AdminSubRole =
  | "SUPER_ADMIN"
  | "OPERATIONS_ADMIN"
  | "CATALOG_ADMIN"
  | "CONTENT_MODERATOR";

export interface ReconciliationItem {
  entityId: string;
  action: ReconciliationAction;
  message: string;
}

export interface ReconciliationResult {
  scope: ReconciliationScope;
  scanned: number;
  updated: number;
  failed: number;
  items: ReconciliationItem[];
}

export interface ReconcilePayload {
  staleMinutes?: number;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface DashboardMetrics {
  revenue: number;
  revenueTrend: number | null;
  ordersInPeriod: number;
  pendingPaymentCount: number;
  stuckConfirmedOrdersCount: number;
  lowStockVariantCount: number;
  pendingReviewCount: number;
  stuckRefundCount: number;
  recentOrders: AdminOrderSummary[];
}

export interface AdminOrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus | string;
  totalAmount: number;
  currency: string;
  createdAt: string;
  userId: string;
  userEmail?: string | null;
}

export interface AdminUserListItem {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: "ACTIVE" | "SUSPENDED";
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt: string;
}

export interface AdminUserListResponse {
  items: AdminUserListItem[];
  pagination: Pagination;
}

export interface AdminUserDetail {
  user: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
    status: "ACTIVE" | "SUSPENDED";
    isEmailVerified: boolean;
    isPhoneVerified: boolean;
    phone?: string | null;
    createdAt: string;
    adminSubRole?: AdminSubRole | null;
  };
  recentOrders: AdminOrderSummary[];
}

export interface AdminProductListItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  isActive: boolean;
  isArchived: boolean;
  variantCount: number;
  totalStock: number;
  createdAt: string;
}

export interface AdminProductListResponse {
  items: AdminProductListItem[];
  pagination: Pagination;
}

export interface AdminProductVariant {
  id: string;
  sku: string;
  size: string;
  color: string;
  price: number;
  salePrice: number | null;
  isActive: boolean;
  thumbnailUrl: string;
  images: Array<{
    url: string;
    publicId: string;
    alt: string;
    position: number;
  }>;
  inventoryStock: number;
  lowStockThreshold: number;
}

export interface AdminProductDetail {
  product: {
    id: string;
    name: string;
    slug: string;
    description?: string;
    category: string;
    isActive: boolean;
    isArchived: boolean;
    createdAt: string;
    updatedAt: string;
  };
  variants: AdminProductVariant[];
}

export interface AdminOrderListResponse {
  items: AdminOrderSummary[];
  pagination: Pagination;
}

export interface AdminOrderDetailOrder {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  userId: string;
  userEmail?: string | null;
  couponCode?: string | null;
  discountAmount?: number;
  shippingAmount?: number;
}

export interface AdminOrderDetailItem {
  id: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface AdminOrderDetailPayment {
  status: string;
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
}

export interface AdminOrderDetailShipment {
  status: string;
  trackingUrl?: string | null;
  awbCode?: string | null;
}

export interface AdminOrderDetailRefund {
  status: string;
  amount: number;
}

export interface AdminOrderDetail {
  order: AdminOrderDetailOrder;
  items: AdminOrderDetailItem[];
  payment: AdminOrderDetailPayment | null;
  shipment: AdminOrderDetailShipment | null;
  refund: AdminOrderDetailRefund | null;
}

export interface AdminInventoryListItem {
  id: string;
  variantId: string;
  sku: string;
  size: string;
  color: string;
  isActive: boolean;
  productName: string;
  stock: number;
  lowStockThreshold: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInventoryListResponse {
  items: AdminInventoryListItem[];
  pagination: Pagination;
}

export interface AuditEventItem {
  id: string;
  eventType: string;
  actorId: string;
  actorEmail?: string | null;
  actorName?: string | null;
  entityType: string;
  entityId: string;
  payloadHash: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AuditEventListResponse {
  items: AuditEventItem[];
  pagination: Pagination;
}

export type AdminCouponType = "FLAT" | "PERCENTAGE";

export interface AdminCoupon {
  id: string;
  code: string;
  type: AdminCouponType;
  value: number;
  minOrderValue: number;
  maxDiscountCap: number | null;
  globalUsageLimit: number | null;
  perUserLimit: number;
  usageCount: number;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCouponListResponse {
  items: AdminCoupon[];
  pagination: Pagination;
}

export interface VariantUploadSignature {
  timestamp: number;
  signature: string;
  apiKey: string;
  cloudName: string;
  folder: string;
  expiresAt: number;
}

export interface UpdateUserStatusPayload {
  status: "ACTIVE" | "SUSPENDED";
  reason: string;
}

export interface UpdateUserRolePayload {
  role: UserRole;
  subRole?: AdminSubRole;
  reason: string;
}

export interface UpdateProductPayload {
  name?: string;
  slug?: string;
  description?: string;
  category?: string;
  isActive?: boolean;
  reason: string;
}

export interface ArchiveProductPayload {
  reason: string;
}

export interface ForceOrderStatusPayload {
  status: OrderStatus | string;
  reason: string;
}

export interface CreateAdminCouponPayload {
  code: string;
  type: AdminCouponType;
  value: number;
  minOrderValue?: number;
  maxDiscountCap?: number | null;
  globalUsageLimit?: number | null;
  perUserLimit?: number;
  expiresAt?: string | null;
  isActive?: boolean;
}

export interface UpdateAdminCouponPayload {
  value?: number;
  minOrderValue?: number;
  maxDiscountCap?: number | null;
  globalUsageLimit?: number | null;
  perUserLimit?: number;
  expiresAt?: string | null;
  isActive?: boolean;
}
