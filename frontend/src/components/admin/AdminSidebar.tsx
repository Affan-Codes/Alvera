import { NavLink } from "react-router"
import {
  Activity,
  BarChart2,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  RefreshCw,
  ShoppingBag,
  TicketPercent,
  Users,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useMeQuery } from "@/hooks/queries/useAuthQueries"
import { useLogoutMutation } from "@/hooks/mutations/useAuthMutations"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { canAccessSection } from "@/utils/adminPermissions"

const navItems = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard, section: "dashboard" },
  { label: "Products", href: "/admin/products", icon: Package, group: "Catalog", section: "products" },
  { label: "Inventory", href: "/admin/inventory", icon: BarChart2, group: "Catalog", section: "inventory" },
  { label: "Orders", href: "/admin/orders", icon: ShoppingBag, group: "Commerce", section: "orders" },
  { label: "Coupons", href: "/admin/coupons", icon: TicketPercent, group: "Commerce", section: "coupons" },
  { label: "Users", href: "/admin/users", icon: Users, group: "Users", section: "users" },
  { label: "Reviews", href: "/admin/reviews", icon: MessageSquare, group: "Content", section: "reviews" },
  { label: "Audit", href: "/admin/audit", icon: Activity, group: "Operations", section: "audit" },
  { label: "Reconciliation", href: "/admin/operations", icon: RefreshCw, group: "Operations", section: "reconciliation" },
]

function groupNavItems(items: typeof navItems) {
  const grouped = new Map<string, typeof navItems>()
  items.forEach((item) => {
    const group = item.group ?? "General"
    if (!grouped.has(group)) grouped.set(group, [])
    grouped.get(group)!.push(item)
  })
  return grouped
}

export function AdminSidebar() {
  const { data } = useMeQuery()
  const { mutateAsync: logout, isPending: isLoggingOut } = useLogoutMutation()

  const subRole = data?.user?.adminSubRole
  const visibleItems = navItems.filter((item) => canAccessSection(subRole, item.section))
  const grouped = groupNavItems(visibleItems)
  const subRoleLabel = data?.user?.adminSubRole ?? "ADMIN"

  return (
    <aside className="flex h-full w-10 flex-shrink-0 flex-col border-r border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)] px-1 py-4 md:w-64 md:px-4">
      <div className="mb-6 flex items-center gap-2 px-1">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[color:var(--color-brand-primary-subtle)] text-[color:var(--color-brand-primary)]">
          <span className="text-sm font-semibold">AC</span>
        </div>
        <div className="hidden flex-col md:flex">
          <span className="text-sm font-semibold text-[color:var(--color-text-primary)]">
            Aaysha Admin
          </span>
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            Operations Console
          </span>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto pr-1 scrollbar-none">
        {[...grouped.entries()].map(([group, items]) => (
          <div key={group} className="space-y-2">
            <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)] md:px-3">
              {group}
            </p>
            <div className="space-y-1">
              {items.map((item) => (
                <NavLink
                  key={item.href}
                  to={item.href}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-[color:var(--color-text-body)] transition",
                      "hover:bg-[color:var(--color-surface-elevated-hover)] hover:text-[color:var(--color-text-primary)]",
                      isActive &&
                        "bg-[color:var(--color-brand-primary-subtle)] text-[color:var(--color-brand-primary)] font-medium"
                    )
                  }
                >
                  <item.icon className="size-4 shrink-0" />
                  <span className="hidden md:inline">{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-6 border-t border-[color:var(--color-border-subtle)] pt-4">
        <div className="flex items-center gap-3 px-1 md:px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[color:var(--color-brand-primary-muted)] text-[color:var(--color-text-primary)]">
            <span className="text-xs font-semibold">
              {data?.user?.fullName?.slice(0, 2).toUpperCase() ?? "AD"}
            </span>
          </div>
          <div className="hidden flex-1 flex-col md:flex">
            <span className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              {data?.user?.fullName ?? "Admin"}
            </span>
            <Badge className="mt-1 w-fit bg-[color:var(--color-brand-primary-subtle)] text-[color:var(--color-brand-primary)]">
              {subRoleLabel.replaceAll("_", " ")}
            </Badge>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="mt-3 w-full gap-2"
          disabled={isLoggingOut}
          onClick={() => void logout()}
        >
          <LogOut className="size-4" />
          <span className="hidden md:inline">{isLoggingOut ? "Signing out..." : "Logout"}</span>
        </Button>
      </div>
    </aside>
  )
}
