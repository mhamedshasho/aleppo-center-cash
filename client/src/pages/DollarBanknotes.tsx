import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Camera, ChevronDown, DollarSign, FileImage, LoaderCircle, RefreshCw, Search, Send, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { neonClient } from "@/lib/neonClient";

type CustomerAccount = { id: number; remoteId?: string; name: string; owner?: string };
type BanknoteRow = {
  id: string;
  dollar_id: string;
  account_id: string;
  payment_name: string;
  payment_date: string;
  front_telegram_message_id?: number | null;
  back_telegram_message_id?: number | null;
  created_at: string;
};
type Props = { workspaceId?: string | null; userId?: string | null; accounts: CustomerAccount[] };

export default function DollarBanknotes({ workspaceId, userId, accounts }: Props) {
  const [rows, setRows] = useState<BanknoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [paymentName, setPaymentName] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [accountId, setAccountId] = useState("");
  const [frontPhoto, setFrontPhoto] = useState<File | null>(null);
  const [backPhoto, setBackPhoto] = useState<File | null>(null);
  const [telegramConnected, setTelegramConnected] = useState(false);
  const [telegramLoading, setTelegramLoading] = useState(true);

  const accountNames = useMemo(() => new Map(accounts.map((account) => [account.remoteId ?? String(account.id), account.name])), [accounts]);
  const filtered = useMemo(() => rows.filter((row) =>
    [row.dollar_id, row.payment_name, accountNames.get(row.account_id) ?? ""].join(" ").toLowerCase().includes(search.toLowerCase()),
  ), [rows, search, accountNames]);

  async function loadRows() {
    if (!workspaceId || !userId) { setRows([]); setLoading(false); return; }
    const { data, error } = await neonClient.from("dollar_banknotes")
      .select("id,dollar_id,account_id,payment_name,payment_date,front_telegram_message_id,back_telegram_message_id,created_at")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });
    if (error) {
      console.error("[DollarBanknotes] load failed", error);
      toast.error("تعذر تحميل سجلات الأوراق النقدية. تأكد من تطبيق تحديث قاعدة البيانات.");
      setRows([]);
    } else setRows((data ?? []) as BanknoteRow[]);
    setLoading(false);
  }

  useEffect(() => { void loadRows(); }, [workspaceId, userId]);

  useEffect(() => {
    let active = true;
    if (!userId) { setTelegramConnected(false); setTelegramLoading(false); return () => { active = false; }; }
    setTelegramLoading(true);
    void neonClient.from("telegram_storage_connections").select("user_id")
      .eq("user_id", userId).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        setTelegramConnected(!error && Boolean(data));
      }).finally(() => { if (active) setTelegramLoading(false); });
    return () => { active = false; };
  }, [userId]);

  const refresh = async () => {
    setRefreshing(true);
    await loadRows();
    setRefreshing(false);
  };

  const clearForm = () => {
    setPaymentName("");
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setAccountId("");
    setFrontPhoto(null);
    setBackPhoto(null);
    setShowForm(false);
  };

  const choosePhoto = (side: "front" | "back", file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("اختر ملف صورة صالحاً"); return; }
    if (file.size > 12 * 1024 * 1024) { toast.error("يجب ألا يتجاوز حجم الصورة 12MB"); return; }
    if (side === "front") setFrontPhoto(file); else setBackPhoto(file);
  };

  const selectedAccount = accounts.find((account) => (account.remoteId ?? String(account.id)) === accountId);

  return <div className="banknotes-page">
    <div className="banknotes-heading">
      <div><span className="banknotes-eyebrow">سجل النقد الأجنبي</span><h1>الأوراق النقدية بالدولار</h1><p>توثيق وجهي كل ورقة نقدية وربطها بدفعة وحساب العميل.</p></div>
      <button className="primary-btn" onClick={() => setShowForm(true)} disabled={!workspaceId || !userId}><DollarSign size={17}/> تسجيل ورقة جديدة</button>
    </div>

    <div className="banknotes-storage-status">
      <div className="banknotes-storage-icon"><Send size={20}/></div>
      <div className="banknotes-storage-copy"><strong>تخزين الصور عبر Telegram الشخصي</strong><span>{telegramLoading ? "جارٍ التحقق من حالة الربط…" : telegramConnected ? "الحساب مرتبط. رفع الصور ينتظر تفعيل واجهة الخادم الآمنة." : "اربط حساب Telegram من الإعدادات قبل حفظ صور الأوراق النقدية."}</span></div>
      <span className={telegramConnected ? "banknotes-status connected" : "banknotes-status"}>{telegramLoading ? "…" : telegramConnected ? "مرتبط" : "غير مرتبط"}</span>
    </div>

    <div className="banknotes-toolbar"><div className="banknotes-search"><Search size={17}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث برقم الورقة أو اسم الدفعة أو العميل…"/></div><button className="secondary-btn" onClick={() => void refresh()} disabled={refreshing}><RefreshCw size={16} className={refreshing ? "banknotes-spin" : ""}/> تحديث</button></div>

    <div className="banknotes-table-wrap">
      {loading ? <div className="banknotes-empty"><LoaderCircle className="banknotes-spin" size={24}/><span>جارٍ تحميل السجلات…</span></div> : filtered.length === 0 ? <div className="banknotes-empty"><FileImage size={30}/><strong>{search ? "لا توجد نتائج مطابقة" : "لا توجد أوراق نقدية مسجلة بعد"}</strong><span>{search ? "جرّب البحث بكلمات مختلفة." : "ستظهر هنا السجلات بعد حفظ أول ورقة نقدية."}</span></div> :
      <table className="banknotes-table"><thead><tr><th>معرّف الدولار</th><th>العميل</th><th>اسم الدفعة</th><th>تاريخ الدفع</th><th>الصور</th></tr></thead><tbody>{filtered.map((row) => <tr key={row.id}><td><strong dir="ltr">{row.dollar_id}</strong></td><td>{accountNames.get(row.account_id) ?? "حساب غير معروف"}</td><td>{row.payment_name}</td><td dir="ltr">{row.payment_date}</td><td><span className="banknotes-photo-count">{row.front_telegram_message_id ? "الوجه الأمامي ✓" : "الأمامي —"} · {row.back_telegram_message_id ? "الخلفي ✓" : "الخلفي —"}</span></td></tr>)}</tbody></table>}
    </div>

    {showForm && <div className="banknotes-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) clearForm(); }}>
      <section className="banknotes-modal" role="dialog" aria-modal="true" aria-labelledby="banknotes-modal-title">
        <div className="banknotes-modal-head"><div><span className="banknotes-eyebrow">سجل جديد</span><h2 id="banknotes-modal-title">توثيق ورقة دولار</h2></div><button className="icon-btn" onClick={clearForm} aria-label="إغلاق"><X size={19}/></button></div>
        <div className="banknotes-form-grid">
          <label className="banknotes-field"><span><UserRound size={15}/> حساب العميل</span><select value={accountId} onChange={(event) => setAccountId(event.target.value)}><option value="">اختر حساب العميل</option>{accounts.map((account) => <option key={account.remoteId ?? account.id} value={account.remoteId ?? String(account.id)}>{account.name}{account.owner ? " — " + account.owner : ""}</option>)}</select></label>
          <label className="banknotes-field"><span><DollarSign size={15}/> اسم الدفعة</span><input value={paymentName} onChange={(event) => setPaymentName(event.target.value)} placeholder="مثال: دفعة نقدية"/></label>
          <label className="banknotes-field"><span><CalendarDays size={15}/> تاريخ الدفع</span><input type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)}/></label>
          <div className="banknotes-photo-fields">
            <label className="banknotes-photo-picker"><Camera size={21}/><strong>الوجه الأمامي</strong><span>{frontPhoto?.name ?? "اختر صورة الوجه الأمامي"}</span><input type="file" accept="image/*" capture="environment" onChange={(event) => choosePhoto("front", event.target.files?.[0])}/></label>
            <label className="banknotes-photo-picker"><Camera size={21}/><strong>الوجه الخلفي</strong><span>{backPhoto?.name ?? "اختر صورة الوجه الخلفي"}</span><input type="file" accept="image/*" capture="environment" onChange={(event) => choosePhoto("back", event.target.files?.[0])}/></label>
          </div>
          {selectedAccount && <p className="banknotes-form-note">سيُربط السجل بحساب: <strong>{selectedAccount.name}</strong>. وسيُنشأ رقم الدولار تلقائياً عند الحفظ.</p>}
        </div>
        <div className="banknotes-modal-footer"><button className="secondary-btn" onClick={clearForm}>إلغاء</button><button className="primary-btn" disabled={!accountId || !paymentName.trim() || !paymentDate || !frontPhoto || !backPhoto || !telegramConnected || telegramLoading} title={!telegramConnected ? "اربط Telegram من الإعدادات أولاً" : "بانتظار تفعيل واجهة رفع الصور الآمنة"} onClick={() => toast.info("رفع الصور والحفظ سيُفعّلان بعد اكتمال واجهة MTProto الآمنة على الخادم.")}>حفظ السجل <ChevronDown size={16}/></button></div>
        <p className="banknotes-security-note"><Send size={14}/> الصور لا تُحفظ في Neon. سيُرسل الوجهان إلى حساب Telegram الشخصي المرتبط، وتُحفظ المراجع فقط في قاعدة البيانات.</p>
      </section>
    </div>}
  </div>;
}
