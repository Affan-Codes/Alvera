import type { ReactNode } from "react"
import { Navigate } from "react-router"
import { useMeQuery } from "@/hooks/queries/useAuthQueries"
import { canAccessSection } from "@/utils/adminPermissions"

interface RequireSectionProps {
  section: string
  children: ReactNode
}

export function RequireSection({ section, children }: RequireSectionProps) {
  const { data, isLoading } = useMeQuery()

  if (isLoading) return null

  const subRole = data?.user?.adminSubRole
  if (!canAccessSection(subRole, section)) {
    return <Navigate to="/admin/dashboard" replace />
  }

  return <>{children}</>
}
