import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, BadgeCheck, Ban, Clock3, CreditCard, Loader2, RefreshCw, ShieldCheck, Users } from "lucide-react";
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

const statusLabels: Record<string, string> = {
  pending: "بانتظار الموافقة",
  free: "مجاني — من أول 10",
  trial: "تجربة 5 أيام",
  paid: "اشتراك مفعّل",
  suspended: "موقوف",
};

function dateLabel(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("ar-SY", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function AdminDashboard({ onBack }: { onBack: () => void }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const refresh = useCallback(async () => {
    if (!neonClient) return;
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

  return (
    <main className="min-h-screen bg-[#f5f6f8] px-3 py-6 text-slate-900 sm:px-6" dir="rtl">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-[.16em] text-red-700"><ShieldCheck size={16} /> REDRO • ADMIN CONTROL</div>
            <h1 className="text-2xl font-black sm:text-3xl">إدارة حسابات Aleppo Center Cash</h1>
            <p className="mt-1 text-sm text-slate-500">الموافقة على الحسابات، إدارة التجارب، وتفعيل الاشتراكات.</p>
          </div>
          <button onClick={onBack} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold shadow-sm hover:bg-slate-50">
            العودة للبرنامج <ArrowLeft size={16} />
          </button>
        </header>

        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-sm text-slate-500"><span>إجمالي الحسابات</span><Users size={18} /></div>
            <div className="mt-2 text-3xl font-black tabular-nums">{users.length}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-sm text-slate-500"><span>المقاعد المجانية المستخدمة</span><BadgeCheck size={18} /></div>
            <div className="mt-2 text-3xl font-black tabular-nums">{freeUsed}<span className="text-lg text-slate-400"> / 10</span></div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-sm text-slate-500"><span>الاشتراكات المدفوعة</span><CreditCard size={18} /></div>
            <div className="mt-2 text-3xl font-black tabular-nums">{users.filter((user) => user.status === "paid" && user.is_paid).length}</div>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div>
              <h2 className="font-extrabold">الحسابات المسجلة</h2>
              <p className="mt-1 text-xs text-slate-500">الحساب لا يستطيع الدخول إلى بيانات البرنامج قبل موافقتك.</p>
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث بالبريد أو الاسم" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-red-400 sm:w-64" />
              <button onClick={() => void refresh()} disabled={loading} aria-label="تحديث" className="rounded-xl border border-slate-200 px-3 text-slate-600 hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={17} className={loading ? "animate-spin" : ""} /></button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500"><Loader2 size={18} className="animate-spin" /> جارٍ تحميل الحسابات…</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">لا توجد حسابات مطابقة.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((user) => {
                const status = user.status ?? "pending";
                const busy = busyUser === user.user_id;
                return (
                  <article key={user.user_id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="break-all font-bold" dir="ltr">{user.email}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span>{user.display_name || "بدون اسم"}</span>
                        <span>التسجيل: {dateLabel(user.created_at)}</span>
                        {status === "trial" && <span className="inline-flex items-center gap-1"><Clock3 size={12} /> تنتهي: {dateLabel(user.trial_ends_at)}</span>}
                      </div>
                      <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${status === "paid" || status === "free" ? "bg-emerald-50 text-emerald-700" : status === "trial" ? "bg-amber-50 text-amber-700" : status === "suspended" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600"}`}>{statusLabels[status] ?? statusLabels.pending}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(status === "pending" || status === "suspended" || (status === "trial" && user.trial_ends_at && new Date(user.trial_ends_at).getTime() <= Date.now())) && (
                        <button disabled={busy} onClick={() => void runAction(user, "approve")} className="rounded-xl bg-red-700 px-3 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50">{busy ? "..." : "موافقة على الدخول"}</button>
                      )}
                      {status !== "paid" && status !== "free" && (
                        <button disabled={busy} onClick={() => void runAction(user, "paid")} className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50">تفعيل مدفوع</button>
                      )}
                      {status !== "suspended" && (
                        <button disabled={busy} onClick={() => void runAction(user, "suspend")} className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"><span className="inline-flex items-center gap-1"><Ban size={13} /> إيقاف</span></button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <p className="text-center text-xs text-slate-400">كل إجراء إداري يُتحقق منه داخل Neon؛ إظهار هذه الصفحة وحده لا يمنح صلاحية.</p>
      </div>
    </main>
  );
}
