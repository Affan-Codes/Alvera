import type { ReactNode } from "react"
import { ChevronRight } from "lucide-react"
import { Link } from "react-router"

interface BreadcrumbItem {
  label: string
  href?: string
}

interface AdminTopBarProps {
  title: string
  breadcrumb: BreadcrumbItem[]
  action?: ReactNode
}

export function AdminTopBar({ title, breadcrumb, action }: AdminTopBarProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-[color:var(--color-border-subtle)] pb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <nav className="flex flex-wrap items-center gap-2 text-xs text-[color:var(--color-text-secondary)]">
            {breadcrumb.map((crumb, index) => (
              <span key={crumb.href ?? crumb.label} className="flex items-center gap-2">
                {crumb.href ? (
                  <Link
                    to={crumb.href}
                    className="transition-colors hover:text-[color:var(--color-text-primary)]"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-[color:var(--color-text-primary)]">
                    {crumb.label}
                  </span>
                )}
                {index < breadcrumb.length - 1 ? (
                  <ChevronRight className="size-3 text-[color:var(--color-text-tertiary)]" />
                ) : null}
              </span>
            ))}
          </nav>
          <h1 className="text-2xl font-semibold tracking-tight font-[var(--font-display)] text-[color:var(--color-text-primary)]">
            {title}
          </h1>
        </div>
        {action ? <div className="flex items-center gap-2">{action}</div> : null}
      </div>
    </div>
  )
}
