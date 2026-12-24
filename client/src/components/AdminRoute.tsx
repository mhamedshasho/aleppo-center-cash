import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import AdminDashboard from "@/components/AdminDashboard";
import { getSupabaseSession, supabase, onSupabaseAuthStateChange, signOutSupabase } from "@/lib/supabase";

type AccessCheck = { is_admin?: boolean };

export default function AdminRoute() {
  const [session, setSession] = useState<Awaited<ReturnType<typeof getSupabaseSession>>>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const current = await getSupabaseSession();
        if (!active) return;
        setSession(current);
        if (!current || !supabase) {
          setIsAdmin(false);
          setLoading(false);
          return;
        }
        const { data, error: accessError } = await supabase.rpc("get_my_app_access");
        if (accessError) throw accessError;
        if (!active) return;
        setIsAdmin(Boolean((data as AccessCheck | null)?.is_admin));
        setError("");
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "تعذر التحقق من صلاحية الأدمن.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void check();
    const subscription = onSupabaseAuthStateChange((_event, next) => {
      if (!active) return;
      setSession(next);
      void check();
    });
    return () => {
      active = false;
      subscription.data.subscription.unsubscribe();
    };
  }, []);

  if (loading) return <div className="cloud-loading"><Loader2 className="spin" size={22} /> عم نتحقق من صلاحية الإدارة…</div>;

  if (!session) return (
    <main className="login-shell" dir="rtl">
      <section className="login-card">
        <div className="brand-mark large"><ShieldCheck size={30} /></div>
        <div className="eyebrow">REDRO • ADMIN ACCESS</div>
        <h1>لوحة<br /><em>الإدارة</em></h1>
        <p className="login-copy">سجّل الدخول أولاً بحساب الأدمن المعتمد لفتح لوحة إدارة الحسابات والاشتراكات.</p>
        {error && <p className="login-copy">{error}</p>}
        <a className="primary-btn full" href={import.meta.env.BASE_URL}>الانتقال لتسجيل الدخول <ArrowLeft size={17} /></a>
      </section>
    </main>
  );

  if (!isAdmin) return (
    <main className="login-shell" dir="rtl">
      <section className="login-card">
        <div className="brand-mark large"><ShieldCheck size={30} /></div>
        <h1>غير مصرح<br /><em>بالوصول</em></h1>
        <p className="login-copy">هذا الحساب لا يملك صلاحية الأدمن. سجّل الخروج ثم ادخل بالحساب الإداري المعتمد.</p>
        {error && <p className="login-copy">{error}</p>}
        <button className="primary-btn full" onClick={() => { void signOutSupabase().then(() => window.location.assign(import.meta.env.BASE_URL)); }}>تسجيل الخروج <ArrowLeft size={17} /></button>
      </section>
    </main>
  );

  return <AdminDashboard onBack={() => window.location.assign(import.meta.env.BASE_URL)} />;
}
