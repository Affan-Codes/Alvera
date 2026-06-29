import { Outlet, useLocation } from "react-router"
import { AnimatePresence, motion } from "framer-motion"
import { AdminSidebar } from "@/components/admin/AdminSidebar"

export function AdminLayout() {
  const location = useLocation()

  return (
    <div className="flex h-screen overflow-hidden bg-[color:var(--color-surface-canvas)]">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  )
}
