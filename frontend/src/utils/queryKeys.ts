export const queryKeys = {
  auth: {
    all: ["auth"] as const,
    me: () => ["auth", "me"] as const,
  },
  users: {
    all: ["users"] as const,
    profile: () => ["users", "profile"] as const,
  },
  products: {
    all: ["products"] as const,
    lists: () => ["products", "list"] as const,
    list: () => ["products", "list"] as const,
    details: () => ["products", "detail"] as const,
    detail: (productId: string) => ["products", "detail", productId] as const,
    reviews: (productId: string, page: number, limit: number) =>
      ["products", "reviews", productId, page, limit] as const,
  },
  reviews: {
    all: ["reviews"] as const,
    pending: (page: number, limit: number) =>
      ["reviews", "pending", page, limit] as const,
  },
  orders: {
    all: ["orders"] as const,
    lists: () => ["orders", "list"] as const,
    list: () => ["orders", "list"] as const,
    details: () => ["orders", "detail"] as const,
    detail: (orderId: string) => ["orders", "detail", orderId] as const,
    timeline: (orderId: string) => ["orders", "timeline", orderId] as const,
  },
  addresses: {
    all: ["addresses"] as const,
    list: () => ["addresses", "list"] as const,
  },
  shipments: {
    all: ["shipments"] as const,
    detail: (orderId: string) => ["shipments", "detail", orderId] as const,
  },
  config: {
    all: ["config"] as const,
    checkout: () => ["config", "checkout"] as const,
  },
  cart: {
    all: ["cart"] as const,
    validation: (items: unknown) => ["cart", "validation", items] as const,
  },
  coupons: {
    all: ["coupons"] as const,
    preview: (couponCode: string, items: unknown) =>
      ["coupons", "preview", couponCode, items] as const,
  },
  admin: {
    all: ["admin"] as const,
    dashboard: (params?: unknown) => ["admin", "dashboard", params ?? {}] as const,
    users: (params?: unknown) => ["admin", "users", params ?? {}] as const,
    user: (userId: string) => ["admin", "user", userId] as const,
    products: (params?: unknown) => ["admin", "products", params ?? {}] as const,
    product: (productId: string) => ["admin", "product", productId] as const,
    orders: (params?: unknown) => ["admin", "orders", params ?? {}] as const,
    order: (orderId: string) => ["admin", "order", orderId] as const,
    inventory: (params?: unknown) => ["admin", "inventory", params ?? {}] as const,
    audit: (params?: unknown) => ["admin", "audit", params ?? {}] as const,
    coupons: (params?: unknown) => ["admin", "coupons", params ?? {}] as const,
    reconciliation: {
      payments: () => ["admin", "reconciliation", "payments"] as const,
      shipments: () => ["admin", "reconciliation", "shipments"] as const,
    },
  },
} as const;
