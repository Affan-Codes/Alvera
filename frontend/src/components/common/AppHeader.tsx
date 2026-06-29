import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { LogOut, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useLogoutMutation } from "@/hooks/mutations/useAuthMutations";
import { useMeQuery } from "@/hooks/queries/useAuthQueries";
import { useCartStore } from "@/state/cart.store";
import { useUiStore } from "@/state/ui.store";
import { ROUTES } from "@/utils/constants";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { to: ROUTES.home, label: "Collection" },
  { to: ROUTES.orders, label: "Orders", authRequired: true },
] as const;

function DesktopNavLink({ to, label }: { to: string; label: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "relative pb-1 text-[11px] font-medium uppercase tracking-[0.22em] transition-colors duration-200",
          isActive
            ? "text-foreground"
            : "text-muted-foreground hover:text-foreground",
        )
      }
    >
      {({ isActive }) => (
        <>
          {label}
          {isActive && (
            <motion.span
              layoutId="nav-underline"
              className="absolute -bottom-0.5 left-0 right-0 h-px bg-[var(--color-brand-primary)]"
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
            />
          )}
        </>
      )}
    </NavLink>
  );
}

function MobileNavLink({
  to,
  label,
  onClick,
}: {
  to: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          "flex items-center justify-between border-b border-border/30 py-5 transition-colors duration-200",
          isActive
            ? "text-[var(--color-brand-primary)]"
            : "text-foreground hover:text-[var(--color-brand-primary)]",
        )
      }
    >
      {({ isActive }) => (
        <>
          <span className="font-[family-name:var(--font-display)] text-[2rem] font-semibold leading-none tracking-tight">
            {label}
          </span>
          <motion.span
            animate={{ x: isActive ? 4 : 0, opacity: isActive ? 1 : 0.25 }}
            transition={{ duration: 0.2 }}
            className="text-xl text-[var(--color-brand-primary)]"
          >
            {"\u2192"}
          </motion.span>
        </>
      )}
    </NavLink>
  );
}

export function AppHeader() {
  const { data } = useMeQuery();
  const { mutateAsync: logout, isPending: isLoggingOut } = useLogoutMutation();
  const cartCount = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.quantity, 0),
  );
  const mobileNavOpen = useUiStore((state) => state.mobileNavOpen);
  const setMobileNavOpen = useUiStore((state) => state.setMobileNavOpen);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const isCartActive = location.pathname === ROUTES.cart;

  const isAuthenticated = Boolean(data?.user);
  const isAdmin = data?.user?.role === "ADMIN";
  const firstName = data?.user?.fullName?.split(" ")[0] ?? null;

  const visibleNavLinks = NAV_LINKS.filter(
    (link) => !("authRequired" in link && link.authRequired) || isAuthenticated,
  );

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 8);
    handler();
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname, setMobileNavOpen]);

  function handleSearchClick() {
    const el = document.getElementById("catalog-search-input");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => (el as HTMLInputElement).focus(), 380);
    }
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-50 transition-all duration-300",
        scrolled
          ? "border-b border-border bg-background/97 backdrop-blur-xl [box-shadow:var(--shadow-sm)]"
          : "border-b border-border/40 bg-background/90 backdrop-blur-lg",
      )}
    >
      <div className="border-b border-border/30 bg-[var(--color-surface-canvas-subtle)]">
        <div className="mx-auto grid h-8 max-w-7xl grid-cols-1 items-center px-4 text-center sm:grid-cols-3 sm:text-left sm:px-6 lg:px-8">
          <span className="hidden text-[10px] uppercase tracking-[0.2em] text-muted-foreground sm:block">
            Aaysha Collections
          </span>
          <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground sm:text-center">
            Free delivery on orders above &#8377;1,999
          </span>
          <span className="hidden text-right text-[10px] uppercase tracking-[0.2em] text-muted-foreground sm:block">
            New Season In
          </span>
        </div>
      </div>

      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-4">
        <Link
          to={ROUTES.home}
          className="justify-self-start font-[family-name:var(--font-display)] text-[1.55rem] font-semibold leading-none tracking-tight text-foreground transition-opacity hover:opacity-70"
        >
          Aaysha
          <span className="text-[var(--color-brand-primary)]">
            &thinsp;Collections
          </span>
        </Link>

        <nav
          className="hidden items-center gap-9 md:flex"
          aria-label="Primary navigation"
        >
          {visibleNavLinks.map((link) => (
            <DesktopNavLink key={link.to} to={link.to} label={link.label} />
          ))}
          {isAdmin && <DesktopNavLink to={ROUTES.admin} label="Admin" />}
        </nav>

        <div className="flex items-center justify-end gap-0.5">
          <button
            type="button"
            aria-label="Search collection"
            onClick={handleSearchClick}
            className="hidden h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground md:inline-flex"
          >
            <Search className="h-[17px] w-[17px]" />
          </button>

          <Link
            to={ROUTES.cart}
            aria-label={cartCount > 0 ? `Cart, ${cartCount} items` : "Cart"}
            className={cn(
              "relative inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors",
              isCartActive
                ? "bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary)]"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <ShoppingBag
              className={cn(
                "h-[17px] w-[17px] transition-colors",
                isCartActive && "text-[var(--color-brand-primary)]",
              )}
            />
            <AnimatePresence>
              {cartCount > 0 && (
                <motion.span
                  key="badge"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 25 }}
                  className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--color-brand-primary)] px-1 text-[9px] font-bold text-[var(--color-text-primary-on-brand)]"
                >
                  {cartCount > 99 ? "99+" : cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </Link>

          {isAuthenticated ? (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={firstName ? `${firstName}'s account` : "My account"}
                  className="hidden h-9 w-9 items-center justify-center rounded-xl text-muted-foreground outline-none focus-visible:ring-0 focus-visible:ring-offset-0 transition-colors hover:bg-accent hover:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground md:inline-flex"
                >
                  <User className="h-[17px] w-[17px]" />
                </button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" sideOffset={8} className="min-w-[180px]">
                {firstName ? (
                  <>
                    <DropdownMenuLabel className="font-normal">
                      <p className="text-xs font-medium text-foreground">{firstName}</p>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        My Account
                      </p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                  </>
                ) : null}

                <DropdownMenuItem asChild>
                  <Link to={ROUTES.profile} className="flex cursor-pointer items-center gap-2.5">
                    <User className="h-4 w-4" />
                    Profile
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onSelect={() => void logout()}
                  disabled={isLoggingOut}
                  className="flex cursor-pointer items-center gap-2.5 text-destructive focus:text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                  {isLoggingOut ? "Signing out\u2026" : "Sign Out"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button
              asChild
              size="sm"
              className="hidden h-8 rounded-full px-5 text-[10px] uppercase tracking-[0.18em] md:inline-flex"
            >
              <Link to={ROUTES.login}>Sign In</Link>
            </Button>
          )}

          <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label={mobileNavOpen ? "Close menu" : "Open menu"}
                className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground md:hidden"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {mobileNavOpen ? (
                    <motion.span
                      key="x"
                      initial={{ rotate: -90, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: 90, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                    >
                      <X className="h-5 w-5" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="menu"
                      initial={{ rotate: 90, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: -90, opacity: 0 }}
                      transition={{ duration: 0.16 }}
                    >
                      <Menu className="h-5 w-5" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </SheetTrigger>

            <SheetContent
              side="right"
              showCloseButton={false}
              className="flex w-[85vw] max-w-[360px] flex-col border-l border-border/40 bg-[var(--color-surface-canvas)] p-0"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-border/30 px-6 py-5">
                <Link
                  to={ROUTES.home}
                  onClick={() => setMobileNavOpen(false)}
                  className="font-[family-name:var(--font-display)] text-xl font-semibold leading-none text-foreground"
                >
                  Aaysha
                  <span className="text-[var(--color-brand-primary)]">
                    &thinsp;Collections
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close menu"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-1 flex-col overflow-y-auto px-6 py-6">
                <nav aria-label="Mobile navigation" className="mb-6">
                  {visibleNavLinks.map((link) => (
                    <MobileNavLink
                      key={link.to}
                      to={link.to}
                      label={link.label}
                      onClick={() => setMobileNavOpen(false)}
                    />
                  ))}
                  {isAdmin && (
                    <MobileNavLink
                      to={ROUTES.admin}
                      label="Admin"
                      onClick={() => setMobileNavOpen(false)}
                    />
                  )}
                </nav>

                <Link
                  to={ROUTES.cart}
                  onClick={() => setMobileNavOpen(false)}
                  className="flex items-center justify-between rounded-2xl border border-border/50 bg-card px-5 py-4 transition-all hover:border-[var(--color-brand-primary)]/40 hover:bg-[var(--color-brand-primary-subtle)]"
                >
                  <div className="flex items-center gap-3">
                    <ShoppingBag className="h-5 w-5 text-muted-foreground" />
                    <span className="text-sm font-medium text-foreground">
                      Your Bag
                    </span>
                  </div>
                  {cartCount > 0 ? (
                    <span className="flex h-6 min-w-[1.5rem] items-center justify-center rounded-full bg-[var(--color-brand-primary)] px-2 text-[10px] font-bold text-[var(--color-text-primary-on-brand)]">
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Empty</span>
                  )}
                </Link>

                <div className="flex-1" />

                <div className="mt-6 space-y-3 border-t border-border/30 pt-6">
                  {isAuthenticated ? (
                    <>
                      <div className="flex items-center gap-3 rounded-2xl bg-[var(--color-brand-primary-subtle)] px-4 py-4">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary-muted)] text-[var(--color-brand-primary)]">
                          <User className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {firstName ?? "My Account"}
                          </p>
                          <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                            Signed in
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full rounded-full border-border/60 text-sm"
                        asChild
                        onClick={() => setMobileNavOpen(false)}
                      >
                        <Link to={ROUTES.profile}>View Profile</Link>
                      </Button>
                      <button
                        type="button"
                        disabled={isLoggingOut}
                        onClick={() => {
                          void logout();
                          setMobileNavOpen(false);
                        }}
                        className="w-full rounded-full border border-border/40 py-2.5 text-center text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {isLoggingOut ? "Signing out\u2026" : "Sign Out"}
                      </button>
                    </>
                  ) : (
                    <>
                      <Button
                        asChild
                        className="w-full rounded-full text-[11px] uppercase tracking-[0.18em]"
                        onClick={() => setMobileNavOpen(false)}
                      >
                        <Link to={ROUTES.login}>Sign In</Link>
                      </Button>
                      <p className="text-center text-[10px] text-muted-foreground">
                        New here?{" "}
                        <Link
                          to={ROUTES.register}
                          onClick={() => setMobileNavOpen(false)}
                          className="text-[var(--color-brand-primary)] underline-offset-2 hover:underline"
                        >
                          Create account
                        </Link>
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="shrink-0 border-t border-border/20 px-6 py-3">
                <p className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground/40">
                  &copy; {new Date().getFullYear()} Aaysha Collections
                </p>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
