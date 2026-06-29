import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { useMeQuery } from "@/hooks/queries/useAuthQueries";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { resolvePostAuthRoute } from "@/auth/resolvePostAuth";

interface PublicOnlyRouteProps {
  children: ReactNode;
}

export function PublicOnlyRoute({ children }: PublicOnlyRouteProps) {
  const { data, isLoading } = useMeQuery();

  if (isLoading) {
    return <LoadingSpinner label="Checking session..." />;
  }

  if (data?.user) {
    return <Navigate to={resolvePostAuthRoute(data.user)} replace />;
  }

  return <>{children}</>;
}
