import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bell,
  Gift,
  Home,
  ListChecks,
  LogOut,
  Package,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import UsersPage from "./pages/Users";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";

export type PageKey = "dashboard" | "products" | "users" | "analytics" | "rules" | "gifts" | "tasks" | "security" | "settings" | "logout";

export type AuraAccount = {
  id: number;
  name: string;
  owner: string;
  payments: { id: number; name: string; amount: number; currency: "SYP" | "USD"; type: "credit" | "debit"; date: string }[];
};

const navMain: { key: PageKey; label: string; icon: LucideIcon }[] = [
  { key: "dashboard", label: "Dashboard", icon: Home },
  { key: "products", label: "Products", icon: Package },
  { key: "users", label: "Users", icon: Users },
  { key: "analytics", label: "Analytics", icon: BarChart3 },
  { key: "rules", label: "Rules & pricing", icon: ListChecks },
  { key: "gifts", label: "Gifts", icon: Gift },
  { key: "tasks", label: "Tasks", icon: ListChecks },
  { key: "security", label: "Security", icon: ShieldCheck },
];

const navBottom: { key: PageKey; label: string; icon: LucideIcon }[] = [
  { key: "settings", label: "Settings", icon: Settings2 },
  { key: "logout", label: "Log out", icon: LogOut },
];

const pages: Record<string, () => ReactNode> = {
  dashboard: () => <Dashboard />,
  products: () => <Products />,
  users: () => <UsersPage />,
  analytics: () => <Analytics />,
  rules: () => <Settings />,
  gifts: () => <Settings variant="gifts" />,
  tasks: () => <Settings variant="tasks" />,
  security: () => <Settings variant="security" />,
  settings: () => <Settings variant="general" />,
};

const pageOrder: PageKey[] = ["dashboard", "products", "users", "analytics", "rules", "gifts", "tasks", "security", "settings"];

function NavItem({ item, active, onClick }: { item: (typeof navMain)[number]; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={item.label}
      className="group relative flex h-11 w-11 items-center justify-center rounded-2xl"
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          className="absolute inset-0 rounded-2xl bg-white shadow-[0_10px_24px_-8px_rgba(167,139,250,0.9)]"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      )}
      <motion.span whileHover={{ scale: 1.12 }} whileTap={{ scale: 0.92 }} className="relative z-10">
        <Icon size={19} strokeWidth={2} className={active ? "text-[#4f3fd6]" : "text-white/55 group-hover:text-white"} />
      </motion.span>
      {/* tooltip */}
      <span className="pointer-events-none absolute left-[58px] z-50 whitespace-nowrap rounded-lg bg-[#1c1650] px-3 py-1.5 text-xs font-medium text-white opacity-0 shadow-xl transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 -translate-x-2">
        {item.label}
      </span>
    </button>
  );
}

export function Sidebar({ page, onNavigate, compact }: { page: PageKey; onNavigate: (p: PageKey) => void; compact?: boolean }) {
  return (
    <motion.aside
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.15, duration: 0.5 }}
      className={`aura-navy z-30 flex shrink-0 flex-col items-center rounded-[26px] ${compact ? "w-[62px] py-3" : "w-[76px] py-4"}`}
      style={{ background: "linear-gradient(180deg,#2b2478 0%,#1c1650 55%,#16103f 100%)" }}
    >
      <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-lg font-bold text-white">
        <span className="aura-text-gradient">A</span>
      </div>
      <nav className="flex flex-1 flex-col items-center gap-1.5">
        {navMain.map((n) => (
          <NavItem key={n.key} item={n} active={page === n.key} onClick={() => onNavigate(n.key)} />
        ))}
      </nav>
      <div className="flex flex-col items-center gap-1.5">
        {navBottom.map((n) => (
          <NavItem key={n.key} item={n} active={page === n.key} onClick={() => onNavigate(n.key)} />
        ))}
      </div>
    </motion.aside>
  );
}

/** Splash: purple glow + white "A" badge that pulses and expands away. */
export function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLeaving(true), 1150);
    return () => clearTimeout(t);
  }, []);
  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center"
      initial={{ opacity: 1 }}
      animate={leaving ? { opacity: 0, scale: 1.35 } : { opacity: 1 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      onAnimationComplete={() => leaving && onDone()}
      style={{
        background:
          "radial-gradient(900px 600px at 20% 15%, #3b2fa8 0%, transparent 60%), radial-gradient(800px 600px at 90% 85%, #5b48e8 0%, transparent 55%), linear-gradient(135deg,#1c1650,#2a2178)",
      }}
    >
      <motion.div
        className="relative flex h-24 w-24 items-center justify-center rounded-[30px] bg-white"
        initial={{ scale: 0.4, opacity: 0, rotate: -12 }}
        animate={{ scale: [0.4, 1, 1.06, 1], opacity: 1, rotate: 0 }}
        transition={{ duration: 1.1, times: [0, 0.45, 0.7, 1], ease: "easeOut" }}
      >
        <motion.span
          className="absolute inset-0 rounded-[30px] bg-white/40"
          animate={{ scale: [1, 1.8], opacity: [0.6, 0] }}
          transition={{ duration: 1.1, repeat: Infinity }}
        />
        <span className="text-4xl font-bold text-[#2b2478]">A</span>
      </motion.div>
    </motion.div>
  );
}

export function AppView({
  page,
  onNavigate,
  compact,
}: {
  page: PageKey;
  onNavigate: (p: PageKey) => void;
  compact?: boolean;
}) {
  const idx = Math.max(0, pageOrder.indexOf(page));
  return (
    <div className={`aura-bg flex h-full w-full ${compact ? "gap-3 p-3" : "gap-4 p-3 md:gap-5 md:p-5 lg:p-6"}`}>
      <Sidebar page={page} onNavigate={onNavigate} compact={compact} />
      <main className="aura-soft relative min-w-0 flex-1 overflow-hidden rounded-[26px]">
        <AnimatePresence mode="popLayout" initial={false} custom={idx}>
          <motion.div
            key={page}
            className="absolute inset-0 overflow-y-auto"
            initial={{ opacity: 0, x: 60 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -60 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className={compact ? "p-5" : "p-5 md:p-7"}>{page === "dashboard" ? <Dashboard accounts={accounts} workspaceName={workspaceName} /> : pages[page]()}</div>
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

export default function AuraDashboard({
  defaultPage = "dashboard",
  showSplash = true,
  onLogout,
}: {
  defaultPage?: PageKey;
  showSplash?: boolean;
  onLogout?: () => void;
}) {
  const [page, setPage] = useState<PageKey>(defaultPage);
  const [booting, setBooting] = useState(showSplash);
  const handleNavigate = (nextPage: PageKey) => {
    if (nextPage === "logout") {
      onLogout?.();
      return;
    }
    setPage(nextPage);
  };
  return (
    <div className="aura-root h-full w-full">
      <AppView page={page} onNavigate={handleNavigate} accounts={accounts} workspaceName={workspaceName} />
      <AnimatePresence>{booting && <Splash onDone={() => setBooting(false)} />}</AnimatePresence>
    </div>
  );
}

/** Shared page header (title + subtitle + right actions). */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight text-[#1b1642]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function IconBtn({ children, label }: { children: ReactNode; label: string }) {
  return (
    <motion.button
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.94 }}
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-[#1b1642]/70 shadow-sm ring-1 ring-white"
    >
      {children}
    </motion.button>
  );
}

export const icons = { Search, Bell };
