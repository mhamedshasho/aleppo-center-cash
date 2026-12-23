import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity, ArrowDownLeft, ArrowLeft, ArrowUpRight, BadgeCheck, Bell,
  ChartNoAxesCombined, Check, Clock3, CreditCard, LayoutDashboard,
  Loader2, LogOut, RefreshCw, Search, Settings2, ShieldCheck,
  UserRound, Users, X, Ban
} from "lucide-react";
import { toast } from "sonner";
import { neonClient } from "@/lib/neonClient";

type AccessStatus = "pending" | "free" | "trial" | "paid" | "suspended" | null;
type AdminUser = {
  user_id: string;
  email: string;
  display_name: string | null;
  status: AccessStatus;
  is_paid: boolean | null;
  free_slot: boolean | null;
  trial_ends_at: string | null;
  created_at: string;
};
type Page = "overview" | "accounts" | "analytics" | "settings";

const statusLabels: Record<string, string> = {
  pending: "بانتظار الموافقة",
  free: "مقعد مجاني",
  trial: "فترة تجريبية",
  paid: "اشتراك مفعّل",
  suspended: "موقوف",
};
const statusStyles: Record<string, string> = {
  pending: "border-amber-400/20 bg-amber-400/10 text-amber-200",
  free: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  trial: "border-sky-400/20 bg-sky-400/10 text-sky-200",
  paid: "border-violet-400/20 bg-violet-400/10 text-violet-200",
  suspended: "border-rose-400/20 bg-rose-400/10 text-rose-300",
};

function dateLabel(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("ar-SY", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
function shortDate() {
  return new Intl.DateTimeFormat("ar-SY", { dateStyle: "full" }).format(new Date());
}
function GlassCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[22px] border border-white/[0.09] bg-white/[0.045] shadow-[0_18px_60px_rgba(0,0,0,.18)] backdrop-blur-2xl ${className}`}>{children}</div>;
}

export default function AdminDashboard({ onBack }: { onBack: () => void }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState<Page>("overview");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const refresh = useCallback(async () => {
    if (!neonClient) {
      setLoading(false);
      toast.error("اتصال Neon غير متاح حالياً.");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await neonClient.rpc("admin_list_app_users");
      if (error) throw error;
      setUsers((Array.isArray(data) ? data : []) as AdminUser[]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      toast.error(message.includes("not_app_admin") ? "هذا الحساب ليس مخوّلاً للإدارة." : message || "تعذر تحميل الحسابات.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const runAction = async (user: AdminUser, action: "approve" | "paid" | "suspend") => {
    if (!neonClient) return;
    setBusyUser(user.user_id);
    try {
      const result = action === "approve"
        ? await neonClient.rpc("admin_approve_app_user", { target_user: user.user_id })
        : action === "paid"
          ? await neonClient.rpc("admin_set_app_user_paid", { target_user: user.user_id, paid: true })
          : await neonClient.rpc("admin_suspend_app_user", { target_user: user.user_id });
      if (result.error) throw result.error;
      if (action === "approve") {
        const status = (result.data as { status?: string } | null)?.status;
        toast.success(status === "free" ? "تمت الموافقة — حُجز مقعد مجاني." : "تمت الموافقة — بدأت التجربة لمدة 5 أيام.");
      } else {
        toast.success(action === "paid" ? "تم تفعيل الاشتراك المدفوع." : "تم إيقاف الحساب.");
      }
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تنفيذ العملية.");
    } finally {
      setBusyUser(null);
    }
  };

  const filtered = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return users;
    return users.filter((user) => user.email.toLowerCase().includes(value) || (user.display_name ?? "").toLowerCase().includes(value));
  }, [users, search]);

  const freeUsed = users.filter((user) => user.free_slot && user.status === "free").length;
  const paidCount = users.filter((user) => user.status === "paid" && user.is_paid).length;
  const pendingCount = users.filter((user) => !user.status || user.status === "pending").length;
  const trialCount = users.filter((user) => user.status === "trial").length;
  const activeCount = users.filter((user) => ["free", "trial", "paid"].includes(user.status ?? "")).length;
  const distribution = [
    { key: "paid", label: "اشتراكات مفعّلة", count: paidCount, color: "from-violet-500 to-fuchsia-500" },
    { key: "free", label: "مقاعد مجانية", count: freeUsed, color: "from-emerald-400 to-teal-500" },
    { key: "trial", label: "فترات تجريبية", count: trialCount, color: "from-sky-400 to-blue-500" },
    { key: "pending", label: "بانتظار الموافقة", count: pendingCount, color: "from-orange-400 to-amber-500" },
  ];
  const maxDistribution = Math.max(1, ...distribution.map((item) => item.count));
  const navItems: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "نظرة عامة", icon: LayoutDashboard },
    { id: "accounts", label: "الحسابات", icon: Users },
    { id: "analytics", label: "التحليلات", icon: ChartNoAxesCombined },
    { id: "settings", label: "الإعدادات", icon: Settings2 },
  ];
  const pageTitles: Record<Page, string> = {
    overview: "نظرة عامة",
    accounts: "إدارة الحسابات",
    analytics: "تحليلات الحسابات",
    settings: "إعدادات الإدارة",
  };

  const accountList = (limit?: number) => {
    const list = limit ? filtered.slice(0, limit) : filtered;
    if (loading) return <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-400"><Loader2 size={20} className="animate-spin text-violet-300" /> جارٍ تحميل الحسابات…</div>;
    if (!list.length) return <div className="py-16 text-center text-sm text-slate-400">لا توجد حسابات مطابقة لبحثك.</div>;
    return <div className="divide-y divide-white/[0.06]">
      {list.map((user) => {
        const status = user.status ?? "pending";
        const busy = busyUser === user.user_id;
        return <article key={user.user_id} className="flex flex-col gap-4 px-5 py-4 transition hover:bg-white/[0.025] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-2xl border border-violet-300/15 bg-gradient-to-br from-violet-500/20 to-fuchsia-500/10 text-violet-200"><UserRound size={18} /></div>
            <div className="min-w-0">
              <div className="break-all text-sm font-bold text-white" dir="ltr">{user.email}</div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                <span>{user.display_name || "بدون اسم"}</span><span>التسجيل: {dateLabel(user.created_at)}</span>
                {status === "trial" && <span className="inline-flex items-center gap-1"><Clock3 size={12} /> تنتهي: {dateLabel(user.trial_ends_at)}</span>}
              </div>
              <span className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusStyles[status] ?? statusStyles.pending}`}>{statusLabels[status] ?? statusLabels.pending}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {(status === "pending" || status === "suspended" || (status === "trial" && user.trial_ends_at && new Date(user.trial_ends_at).getTime() <= Date.now())) && (
              <button disabled={busy} onClick={() => void runAction(user, "approve")} className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-50">{busy ? "..." : "الموافقة على الدخول"}</button>
            )}
            {status !== "paid" && status !== "free" && (
              <button disabled={busy} onClick={() => void runAction(user, "paid")} className="rounded-xl border border-violet-400/20 bg-violet-400/10 px-3 py-2 text-xs font-bold text-violet-200 transition hover:bg-violet-400/20 disabled:opacity-50">تفعيل مدفوع</button>
            )}
            {status !== "suspended" && (
              <button disabled={busy} onClick={() => void runAction(user, "suspend")} className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-400/20 disabled:opacity-50"><span className="inline-flex items-center gap-1"><Ban size={13} /> إيقاف</span></button>
            )}
          </div>
        </article>;
      })}
    </div>;
  };

  const statCards = [
    { label: "إجمالي الحسابات", value: users.length, note: "كل الحسابات المسجلة", icon: Users, tone: "from-violet-500 to-indigo-500", glow: "shadow-violet-500/15" },
    { label: "المقاعد المجانية", value: `${freeUsed}/10`, note: "من العرض المجاني الأول", icon: BadgeCheck, tone: "from-emerald-400 to-teal-500", glow: "shadow-emerald-500/15" },
    { label: "الاشتراكات المفعّلة", value: paidCount, note: "حسابات باشتراك مدفوع", icon: CreditCard, tone: "from-fuchsia-500 to-violet-500", glow: "shadow-fuchsia-500/15" },
    { label: "بانتظار الموافقة", value: pendingCount, note: "تحتاج إلى مراجعة", icon: Clock3, tone: "from-orange-400 to-amber-500", glow: "shadow-orange-500/15" },
  ];

  return (
    <main dir="rtl" className="relative min-h-screen overflow-hidden bg-[#090b16] text-slate-100 selection:bg-violet-500/30">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -right-40 -top-40 size-[520px] rounded-full bg-violet-700/20 blur-[130px]" />
        <div className="absolute -bottom-48 left-[25%] size-[560px] rounded-full bg-blue-700/15 blur-[140px]" />
        <div className="absolute right-[42%] top-[35%] size-[360px] rounded-full bg-fuchsia-700/10 blur-[130px]" />
        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,.045)_1px,transparent_1px)] [background-size:26px_26px] opacity-30" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-[1680px]">
        <AnimatePresence>
          {sidebarOpen && <motion.button aria-label="إغلاق القائمة" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden" />}
        </AnimatePresence>
        <motion.aside animate={{ x: sidebarOpen ? 0 : undefined }} className={`fixed inset-y-0 right-0 z-40 flex w-[270px] flex-col border-l border-white/[0.08] bg-[#0d1020]/95 p-5 backdrop-blur-2xl transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"}`}>
          <div className="flex items-center gap-3 px-1 py-2">
            <div className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-blue-500 text-xl font-black text-white shadow-lg shadow-violet-600/25">A</div>
            <div><div className="text-[15px] font-black tracking-wide text-white">REDRO</div><div className="mt-0.5 text-[10px] font-semibold tracking-[.2em] text-slate-500">ALEPPO CENTER CASH</div></div>
          </div>
          <div className="mt-10 px-3 text-[10px] font-bold tracking-[.2em] text-slate-600">WORKSPACE</div>
          <nav className="mt-3 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return <button key={item.id} onClick={() => { setPage(item.id); setSidebarOpen(false); }} className={`group flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-right text-sm font-semibold transition-all ${active ? "border border-violet-400/20 bg-gradient-to-l from-violet-500/20 to-blue-500/10 text-white shadow-[inset_0_0_24px_rgba(139,92,246,.08)]" : "border border-transparent text-slate-400 hover:bg-white/[0.045] hover:text-white"}`}>
                <span className={`grid size-9 place-items-center rounded-xl transition ${active ? "bg-gradient-to-br from-violet-500 to-blue-500 text-white shadow-lg shadow-violet-500/20" : "bg-white/[0.04] text-slate-500 group-hover:text-violet-200"}`}><Icon size={17} /></span>
                {item.label}
                {item.id === "accounts" && pendingCount > 0 && <span className="mr-auto rounded-full bg-orange-400/15 px-2 py-0.5 text-[10px] font-bold text-orange-200">{pendingCount}</span>}
              </button>;
            })}
          </nav>
          <div className="mt-auto">
            <div className="mb-4 rounded-2xl border border-violet-400/15 bg-gradient-to-br from-violet-500/10 to-blue-500/[0.04] p-4">
              <div className="mb-2 flex items-center gap-2 text-violet-200"><ShieldCheck size={16} /><span className="text-xs font-bold">مساحة إدارية آمنة</span></div>
              <p className="text-[11px] leading-6 text-slate-400">تُنفّذ صلاحيات الحسابات والتحقق منها عبر خادم Neon.</p>
            </div>
            <button onClick={onBack} className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.07] px-3.5 py-3 text-sm font-semibold text-slate-400 transition hover:border-white/15 hover:bg-white/[0.04] hover:text-white"><LogOut size={17} /> العودة إلى البرنامج <ArrowLeft className="mr-auto" size={15} /></button>
            <div className="mt-4 px-2 text-[10px] text-slate-600">REDRO ADMIN • V15</div>
          </div>
        </motion.aside>

        <section className="min-w-0 flex-1 px-4 pb-10 pt-5 sm:px-7 lg:px-9 lg:pt-8">
          <header className="mb-8 flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <button onClick={() => setSidebarOpen(true)} className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 lg:hidden"><Activity size={18} /></button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-black tracking-tight text-white sm:text-2xl">Admin Dashboard</h1>
                  <span className="rounded-md border border-orange-300/20 bg-orange-400/10 px-2 py-1 text-[10px] font-black tracking-widest text-orange-300">V15</span>
                </div>
                <p className="mt-1 hidden text-xs text-slate-500 sm:block">REDRO · مركز التحكم والإدارة</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <label className="hidden h-10 w-52 items-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.04] px-3 text-slate-500 transition focus-within:border-violet-400/40 md:flex">
                <Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث عن حساب..." className="w-full bg-transparent text-xs text-white outline-none placeholder:text-slate-600" />
                <kbd className="rounded border border-white/10 px-1.5 py-0.5 text-[9px]">⌘ K</kbd>
              </label>
              <div className="relative">
                <button aria-label="الإشعارات" onClick={() => setNotificationsOpen((v) => !v)} className="relative grid size-10 place-items-center rounded-xl border border-white/[0.09] bg-white/[0.04] text-slate-300 transition hover:bg-white/[0.08]"><Bell size={17} />{pendingCount > 0 && <span className="absolute right-2 top-2 size-1.5 rounded-full bg-orange-400 ring-2 ring-[#0b0d19]" />}</button>
                <AnimatePresence>{notificationsOpen && <motion.div initial={{ opacity: 0, y: 8, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} className="absolute left-0 top-12 z-20 w-64 rounded-2xl border border-white/10 bg-[#15182a] p-4 shadow-2xl"><div className="flex items-center justify-between"><strong className="text-sm text-white">الإشعارات</strong><button onClick={() => setNotificationsOpen(false)}><X size={15} className="text-slate-500" /></button></div><p className="mt-3 text-xs leading-6 text-slate-400">{pendingCount ? `لديك ${pendingCount} حساب بانتظار الموافقة.` : "لا توجد طلبات جديدة بانتظار الموافقة."}</p><button onClick={() => { setPage("accounts"); setNotificationsOpen(false); }} className="mt-3 w-full rounded-xl bg-violet-500/15 px-3 py-2 text-xs font-bold text-violet-200 hover:bg-violet-500/25">عرض الحسابات</button></motion.div>}</AnimatePresence>
              </div>
              <div className="hidden size-10 place-items-center rounded-xl border border-violet-300/15 bg-gradient-to-br from-violet-500/20 to-blue-500/10 text-violet-200 sm:grid"><ShieldCheck size={18} /></div>
            </div>
          </header>

          <AnimatePresence mode="wait">
            <motion.div key={page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .2 }}>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div><div className="mb-1 text-xs font-semibold text-violet-300">لوحة التحكم / {pageTitles[page]}</div><h2 className="text-2xl font-black text-white sm:text-[28px]">{pageTitles[page]}</h2></div>
                <div className="flex items-center gap-2 text-xs text-slate-500"><span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.7)]" /> متصل بقاعدة البيانات <span className="hidden sm:inline">· {shortDate()}</span></div>
              </div>

              {page === "overview" && <>
                <div className="relative mb-6 overflow-hidden rounded-[26px] border border-violet-300/15 bg-gradient-to-l from-[#39236d]/75 via-[#24244e]/75 to-[#182b50]/75 p-6 shadow-[0_20px_70px_rgba(62,42,130,.18)] sm:p-8">
                  <div className="pointer-events-none absolute -left-12 -top-24 size-64 rounded-full bg-fuchsia-500/15 blur-[70px]" />
                  <div className="relative flex flex-wrap items-center justify-between gap-5">
                    <div><div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.07] px-3 py-1.5 text-[11px] font-semibold text-violet-100"><Activity size={13} /> ملخص أداء المركز</div><h3 className="text-xl font-black leading-relaxed text-white sm:text-2xl">مركزك تحت السيطرة،<br className="sm:hidden" /> وكل التفاصيل أمامك.</h3><p className="mt-2 max-w-xl text-xs leading-6 text-indigo-100/65">تابع الحسابات، المقاعد المجانية، وفترات التجربة والاشتراكات من مكان واحد.</p></div>
                    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/10 px-4 py-3"><div className="grid size-10 place-items-center rounded-xl bg-white/10 text-orange-200"><ChartNoAxesCombined size={20} /></div><div><div className="text-[10px] text-indigo-100/60">حالة الحسابات النشطة</div><div className="text-xl font-black text-white">{activeCount}<span className="mr-1 text-xs font-medium text-indigo-100/60">حساب</span></div></div></div>
                  </div>
                </div>

                <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {statCards.map((stat, index) => { const Icon = stat.icon; return <motion.div key={stat.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .06 }} whileHover={{ y: -4 }} className="rounded-[22px] border border-white/[0.08] bg-white/[0.045] p-5 shadow-[0_15px_45px_rgba(0,0,0,.13)] backdrop-blur-xl">
                    <div className="flex items-start justify-between"><span className="text-xs font-semibold text-slate-400">{stat.label}</span><span className={`grid size-10 place-items-center rounded-2xl bg-gradient-to-br ${stat.tone} text-white shadow-lg ${stat.glow}`}><Icon size={18} /></span></div>
                    <div className="mt-4 text-3xl font-black tracking-tight text-white tabular-nums">{stat.value}</div><div className="mt-2 text-[11px] text-slate-500">{stat.note}</div>
                  </motion.div>; })}
                </div>

                <div className="grid gap-5 xl:grid-cols-[1.05fr_1.4fr]">
                  <GlassCard className="p-5 sm:p-6">
                    <div className="mb-6 flex items-center justify-between"><div><h3 className="font-extrabold text-white">توزيع الحسابات</h3><p className="mt-1 text-[11px] text-slate-500">حسب حالة الوصول الحالية</p></div><span className="grid size-9 place-items-center rounded-xl bg-violet-500/10 text-violet-300"><ChartNoAxesCombined size={17} /></span></div>
                    <div className="space-y-5">{distribution.map((item) => <div key={item.key}><div className="mb-2 flex items-center justify-between text-xs"><span className="text-slate-300">{item.label}</span><strong className="text-white tabular-nums">{item.count}</strong></div><div className="h-2 overflow-hidden rounded-full bg-white/[0.06]"><motion.div initial={{ width: 0 }} animate={{ width: `${(item.count / maxDistribution) * 100}%` }} transition={{ duration: .7, delay: .12 }} className={`h-full rounded-full bg-gradient-to-l ${item.color}`} /></div></div>)}</div>
                    <div className="mt-6 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3 text-[11px] leading-6 text-slate-500">الأرقام محسوبة مباشرة من قائمة الحسابات التي يعيدها Neon.</div>
                  </GlassCard>
                  <GlassCard className="overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] p-5"><div><h3 className="font-extrabold text-white">أحدث الحسابات</h3><p className="mt-1 text-[11px] text-slate-500">آخر الحسابات المسجلة في النظام</p></div><button onClick={() => setPage("accounts")} className="rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-violet-200 transition hover:bg-white/[0.05]">كل الحسابات <ArrowLeft className="mr-1 inline" size={13} /></button></div>
                    {accountList(5)}
                  </GlassCard>
                </div>
              </>}

              {page === "accounts" && <GlassCard className="overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-white/[0.07] p-5 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-extrabold text-white">الحسابات المسجلة</h3><p className="mt-1 text-[11px] text-slate-500">الموافقة على الحسابات وإدارة التجارب والاشتراكات.</p></div><div className="flex gap-2"><label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 md:hidden"><Search size={15} className="shrink-0 text-slate-500" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث بالبريد أو الاسم" className="min-w-0 bg-transparent py-2 text-xs text-white outline-none placeholder:text-slate-600" /></label><button onClick={() => void refresh()} disabled={loading} className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/10 text-slate-300 transition hover:bg-white/[0.06] disabled:opacity-50" aria-label="تحديث"><RefreshCw size={16} className={loading ? "animate-spin" : ""} /></button></div></div>
                {accountList()}
              </GlassCard>}

              {page === "analytics" && <div className="grid gap-5 lg:grid-cols-2">
                <GlassCard className="p-6"><h3 className="font-extrabold text-white">نظرة على الحالات</h3><p className="mt-1 text-xs text-slate-500">توزيع الحسابات وفق بيانات الوصول الفعلية.</p><div className="mt-7 space-y-6">{distribution.map((item) => <div key={item.key}><div className="mb-2 flex justify-between text-sm"><span className="text-slate-300">{item.label}</span><span className="font-bold text-white">{item.count}</span></div><div className="h-3 rounded-full bg-white/[0.06]"><div style={{ width: `${users.length ? (item.count / users.length) * 100 : 0}%` }} className={`h-full rounded-full bg-gradient-to-l ${item.color}`} /></div><div className="mt-1 text-left text-[10px] text-slate-600">{users.length ? Math.round((item.count / users.length) * 100) : 0}%</div></div>)}</div></GlassCard>
                <GlassCard className="p-6"><h3 className="font-extrabold text-white">مؤشرات الإدارة</h3><p className="mt-1 text-xs text-slate-500">ملخص مباشر للحسابات الحالية.</p><div className="mt-5 grid grid-cols-2 gap-3">{[{ label: "الحسابات النشطة", value: activeCount, icon: Activity, color: "text-emerald-300 bg-emerald-400/10" }, { label: "الفترات التجريبية", value: trialCount, icon: Clock3, color: "text-sky-300 bg-sky-400/10" }, { label: "الاشتراكات المدفوعة", value: paidCount, icon: CreditCard, color: "text-violet-300 bg-violet-400/10" }, { label: "المقاعد المجانية", value: freeUsed, icon: BadgeCheck, color: "text-teal-300 bg-teal-400/10" }].map((item) => { const Icon = item.icon; return <div key={item.label} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4"><div className={`mb-4 grid size-9 place-items-center rounded-xl ${item.color}`}><Icon size={17} /></div><div className="text-2xl font-black text-white">{item.value}</div><div className="mt-1 text-[11px] text-slate-500">{item.label}</div></div>; })}</div></GlassCard>
              </div>}

              {page === "settings" && <GlassCard className="max-w-3xl p-6 sm:p-8"><div className="mb-5 flex items-center gap-3"><div className="grid size-11 place-items-center rounded-2xl bg-violet-500/15 text-violet-200"><ShieldCheck size={21} /></div><div><h3 className="font-extrabold text-white">أمان وصلاحيات لوحة الإدارة</h3><p className="mt-1 text-xs text-slate-500">معلومات إعدادات الوصول الحالية</p></div></div><div className="divide-y divide-white/[0.07]">{[{ label: "مصدر بيانات الحسابات", value: "Neon Database" }, { label: "التحقق من صلاحية الأدمن", value: "Server-side RPC" }, { label: "الموافقة على الحسابات", value: "admin_approve_app_user" }, { label: "تفعيل الاشتراك المدفوع", value: "admin_set_app_user_paid" }, { label: "إيقاف الحساب", value: "admin_suspend_app_user" }].map((item) => <div key={item.label} className="flex flex-wrap justify-between gap-2 py-4"><span className="text-xs text-slate-400">{item.label}</span><code className="text-xs text-violet-200">{item.value}</code></div>)}</div><p className="mt-5 rounded-xl border border-emerald-400/10 bg-emerald-400/[0.05] p-4 text-xs leading-6 text-emerald-100/70">واجهة الإدارة لا تمنح الصلاحيات بحد ذاتها؛ كل إجراء حساس يبقى خاضعاً للتحقق داخل Neon.</p></GlassCard>}
            </motion.div>
          </AnimatePresence>
          <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-5 text-[10px] text-slate-600"><span>REDRO ALEPPO CENTER CASH · ADMIN CONTROL</span><span>V15 UI · Secure Neon connection</span></footer>
        </section>
      </div>
    </main>
  );
}
