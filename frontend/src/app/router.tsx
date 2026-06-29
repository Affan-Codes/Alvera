import { createBrowserRouter, Navigate } from "react-router";
import { lazy, Suspense } from "react";
import { StoreLayout } from "@/layouts/StoreLayout";
import { AdminLayout } from "@/layouts/AdminLayout";
import { AuthShell } from "@/app/AuthShell";
import { ProtectedRoute } from "@/components/common/ProtectedRoute";
import { PublicOnlyRoute } from "@/components/common/PublicOnlyRoute";
import { RequireSection } from "@/components/common/RequireSection";
import { PageSkeleton } from "@/components/common/PageSkeleton";
import { ROUTES } from "@/utils/constants";

const HomePage = lazy(() => import("@/pages/catalog/HomePage"));
const ProductPage = lazy(() => import("@/pages/catalog/ProductPage"));
const CartPage = lazy(() => import("@/pages/CartPage"));
const CheckoutPage = lazy(() => import("@/pages/CheckoutPage"));
const OrdersPage = lazy(() => import("@/pages/OrdersPage"));
const OrderConfirmationPage = lazy(() => import("@/pages/OrderConfirmationPage"));
const ProfilePage = lazy(() => import("@/pages/profile/ProfilePage"));
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const AdminOrderListPage = lazy(() => import("@/pages/admin/orders/OrderListPage"));
const AdminOrderDetailPage = lazy(() => import("@/pages/admin/orders/OrderDetailPage"));
const AdminCouponListPage = lazy(() => import("@/pages/admin/coupons/CouponListPage"));
const AdminReviewModerationPage = lazy(
  () => import("@/pages/admin/reviews/ReviewModerationPage")
);
const AdminInventoryListPage = lazy(
  () => import("@/pages/admin/inventory/InventoryListPage")
);
const AdminProductListPage = lazy(
  () => import("@/pages/admin/products/ProductListPage")
);
const AdminCreateProductPage = lazy(
  () => import("@/pages/admin/products/CreateProductPage")
);
const AdminProductDetailPage = lazy(
  () => import("@/pages/admin/products/ProductDetailPage")
);
const AdminCreateVariantPage = lazy(
  () => import("@/pages/admin/products/CreateVariantPage")
);
const AdminEditVariantPage = lazy(
  () => import("@/pages/admin/products/EditVariantPage")
);
const AdminUserListPage = lazy(() => import("@/pages/admin/users/UserListPage"));
const AdminUserDetailPage = lazy(() => import("@/pages/admin/users/UserDetailPage"));
const AdminAuditLogPage = lazy(() => import("@/pages/admin/audit/AuditLogPage"));
const AdminOperationsPage = lazy(
  () => import("@/pages/admin/operations/OperationsPage")
);
const LoginPage = lazy(() => import("@/pages/auth/LoginPage"));
const LoginOtpPage = lazy(() => import("@/pages/auth/LoginOtpPage"));
const RegisterPage = lazy(() => import("@/pages/auth/RegisterPage"));
const RequestPasswordResetPage = lazy(() => import("@/pages/auth/RequestPasswordResetPage"));
const RequestPasswordResetConfirmationPage = lazy(
  () => import("@/pages/auth/RequestPasswordResetConfirmationPage")
);
const ResetPasswordPage = lazy(() => import("@/pages/auth/ResetPasswordPage"));
const ResetPasswordResultPage = lazy(() => import("@/pages/auth/ResetPasswordResultPage"));
const VerifyEmailPage = lazy(() => import("@/pages/auth/VerifyEmailPage"));
const VerifyEmailPendingPage = lazy(() => import("@/pages/auth/VerifyEmailPendingPage"));
const VerifyPhonePage = lazy(() => import("@/pages/auth/VerifyPhonePage"));
const VerifyAccountPage = lazy(() => import("@/pages/auth/VerifyAccountPage"));
const OAuthCallbackPage = lazy(() => import("@/pages/auth/OAuthCallbackPage"));
const GoogleOAuthErrorPage = lazy(() => import("@/pages/auth/GoogleOAuthErrorPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));

function LazyRoute({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageSkeleton />}>{children}</Suspense>;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <StoreLayout>
        <LazyRoute>
          <HomePage />
        </LazyRoute>
      </StoreLayout>
    ),
  },
  {
    path: "/products/:productSlug",
    element: (
      <StoreLayout>
        <LazyRoute>
          <ProductPage />
        </LazyRoute>
      </StoreLayout>
    ),
  },
  {
    path: "/cart",
    element: (
      <StoreLayout>
        <LazyRoute>
          <CartPage />
        </LazyRoute>
      </StoreLayout>
    ),
  },
  {
    path: "/checkout",
    element: (
      <StoreLayout>
        <ProtectedRoute>
          <LazyRoute>
            <CheckoutPage />
          </LazyRoute>
        </ProtectedRoute>
      </StoreLayout>
    ),
  },
  {
    path: "/orders",
    element: (
      <StoreLayout>
        <ProtectedRoute>
          <LazyRoute>
            <OrdersPage />
          </LazyRoute>
        </ProtectedRoute>
      </StoreLayout>
    ),
  },
  {
    path: "/orders/confirmation",
    element: (
      <StoreLayout>
        <ProtectedRoute>
          <LazyRoute>
            <OrderConfirmationPage />
          </LazyRoute>
        </ProtectedRoute>
      </StoreLayout>
    ),
  },
  {
    path: "/profile",
    element: (
      <StoreLayout>
        <ProtectedRoute>
          <LazyRoute>
            <ProfilePage />
          </LazyRoute>
        </ProtectedRoute>
      </StoreLayout>
    ),
  },
  {
    path: "/admin",
    element: (
      <ProtectedRoute allowedRoles={["ADMIN"]}>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/admin/dashboard" replace /> },
      {
        path: "dashboard",
        element: (
          <LazyRoute>
            <AdminDashboard />
          </LazyRoute>
        ),
      },
      {
        path: "orders",
        element: (
          <LazyRoute>
            <RequireSection section="orders">
              <AdminOrderListPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "orders/:orderId",
        element: (
          <LazyRoute>
            <RequireSection section="orders">
              <AdminOrderDetailPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "coupons",
        element: (
          <LazyRoute>
            <RequireSection section="coupons">
              <AdminCouponListPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "reviews",
        element: (
          <LazyRoute>
            <RequireSection section="reviews">
              <AdminReviewModerationPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "inventory",
        element: (
          <LazyRoute>
            <RequireSection section="inventory">
              <AdminInventoryListPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "products",
        element: (
          <LazyRoute>
            <RequireSection section="products">
              <AdminProductListPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "products/new",
        element: (
          <LazyRoute>
            <RequireSection section="products">
              <AdminCreateProductPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "products/:productId",
        element: (
          <LazyRoute>
            <RequireSection section="products">
              <AdminProductDetailPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "products/:productId/variants/new",
        element: (
          <LazyRoute>
            <RequireSection section="products">
              <AdminCreateVariantPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "products/:productId/variants/:variantId",
        element: (
          <LazyRoute>
            <RequireSection section="products">
              <AdminEditVariantPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "users",
        element: (
          <LazyRoute>
            <RequireSection section="users">
              <AdminUserListPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "users/:userId",
        element: (
          <LazyRoute>
            <RequireSection section="users">
              <AdminUserDetailPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "audit",
        element: (
          <LazyRoute>
            <RequireSection section="audit">
              <AdminAuditLogPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
      {
        path: "operations",
        element: (
          <LazyRoute>
            <RequireSection section="reconciliation">
              <AdminOperationsPage />
            </RequireSection>
          </LazyRoute>
        ),
      },
    ],
  },
  {
    element: <AuthShell />,
    children: [
      {
        path: "/login",
        element: (
          <PublicOnlyRoute>
            <LazyRoute>
              <LoginPage />
            </LazyRoute>
          </PublicOnlyRoute>
        ),
      },
      {
        path: "/login/otp",
        element: (
          <PublicOnlyRoute>
            <LazyRoute>
              <LoginOtpPage />
            </LazyRoute>
          </PublicOnlyRoute>
        ),
      },
      {
        path: "/register",
        element: (
          <PublicOnlyRoute>
            <LazyRoute>
              <RegisterPage />
            </LazyRoute>
          </PublicOnlyRoute>
        ),
      },
      {
        path: "/request-password-reset",
        element: (
          <PublicOnlyRoute>
            <LazyRoute>
              <RequestPasswordResetPage />
            </LazyRoute>
          </PublicOnlyRoute>
        ),
      },
      {
        path: "/forgot-password",
        element: <Navigate to={ROUTES.requestPasswordReset} replace />,
      },
      {
        path: "/request-password-reset/confirmation",
        element: (
          <PublicOnlyRoute>
            <LazyRoute>
              <RequestPasswordResetConfirmationPage />
            </LazyRoute>
          </PublicOnlyRoute>
        ),
      },
      {
        path: "/reset-password",
        element: (
          <PublicOnlyRoute>
            <LazyRoute>
              <ResetPasswordPage />
            </LazyRoute>
          </PublicOnlyRoute>
        ),
      },
      {
        path: "/reset-password/result",
        element: (
          <PublicOnlyRoute>
            <LazyRoute>
              <ResetPasswordResultPage />
            </LazyRoute>
          </PublicOnlyRoute>
        ),
      },
      {
        path: "/verify-email",
        element: (
          <LazyRoute>
            <VerifyEmailPage />
          </LazyRoute>
        ),
      },
      {
        path: "/verify-email/pending",
        element: (
          <LazyRoute>
            <VerifyEmailPendingPage />
          </LazyRoute>
        ),
      },
      {
        path: "/verify-phone",
        element: (
          <LazyRoute>
            <VerifyPhonePage />
          </LazyRoute>
        ),
      },
      {
        path: "/verify-account",
        element: (
          <LazyRoute>
            <VerifyAccountPage />
          </LazyRoute>
        ),
      },
      {
        path: "/auth/google/callback",
        element: (
          <LazyRoute>
            <OAuthCallbackPage />
          </LazyRoute>
        ),
      },
      {
        path: "/auth/google/error",
        element: (
          <LazyRoute>
            <GoogleOAuthErrorPage />
          </LazyRoute>
        ),
      },
    ],
  },
  {
    path: "*",
    element: (
      <StoreLayout>
        <LazyRoute>
          <NotFoundPage />
        </LazyRoute>
      </StoreLayout>
    ),
  },
]);
