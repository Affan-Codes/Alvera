import { Navigate, useLocation } from "react-router";
import type { ReactNode } from "react";
import { ROUTES } from "@/utils/constants";
import { useMeQuery } from "@/hooks/queries/useAuthQueries";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import type { UserRole } from "@/types";
import { resolvePostAuthRoute } from "@/auth/resolvePostAuth";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const location = useLocation();
  const { data, isLoading, isError } = useMeQuery();

  /*
   * NOTE: Session invalidation (logout-all, password reset) is enforced
   * server-side via sessionVersion on every API request. This component
   * redirects immediately when auth state is cleared client-side, but
   * a user on a page with no pending requests may remain up to 15 minutes
   * after a server-side logout-all event. This is the expected behavior
   * for cookie-based auth without WebSocket push. No polling is added
   * intentionally.
   */

  if (isLoading) {
    return <LoadingSpinner label="Validating session..." />;
  }

  if (isError || !data?.user) {
    return <Navigate to={ROUTES.login} replace state={{ from: location }} />;
  }

  const intendedRoute = `${location.pathname}${location.search}${location.hash}`;
  const nextRoute = resolvePostAuthRoute(data.user, intendedRoute);

  if (nextRoute !== intendedRoute) {
    return <Navigate to={nextRoute} replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(data.user.role)) {
    return <Navigate to={ROUTES.home} replace />;
  }

  return <>{children}</>;
}
