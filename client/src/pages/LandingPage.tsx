import { useState, type ReactNode, type MouseEvent } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowUpRight, BarChart3, Check, Cloud, FileDown, Menu, Moon, ShieldCheck, Wallet, X } from "lucide-react";
import "./landing-page.css";

const APP_BASE_PATH = import.meta.env.BASE_URL;

const ease = [0.22, 1, 0.36, 1] as const;
const reveal = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.72, ease } },
};
const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.11, delayChildren: 0.08 } },
};

function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      variants={reveal}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.18 }}
      transition={{ delay }}
    >
      {children}
    </motion.div>
  );
}

function TiltCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useMotionValue(0), { stiffness: 180, damping: 20 });
  const rotateY = useSpring(useMotionValue(0), { stiffness: 180, damping: 20 });
  const handleMove = (event: MouseEvent<HTMLDivElement>) => {
    if (window.matchMedia("(hover: none)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - rect.left) / rect.width - 0.5);
    y.set((event.clientY - rect.top) / rect.height - 0.5);
    rotateX.set(-y.get() * 7);
    rotateY.set(x.get() * 8);
  };
  const reset = () => { rotateX.set(0); rotateY.set(0); };
  return (
    <motion.div
      className={className}
      style={{ rotateX, rotateY, transformPerspective: 1100, transformStyle: "preserve-3d" }}
      onMouseMove={handleMove}
      onMouseLeave={reset}
      whileHover={{ y: -5 }}
      transition={{ type: "spring", stiffness: 180, damping: 18 }}
    >
      {children}
    </motion.div>
  );
}

const features = [
  { n: "01", icon: Wallet, title: "حسابات العملاء", text: "ملف واضح لكل عميل، مع الرصيد وسجل الحركات والتفاصيل التي تحتاجها في متناول يدك.", className: "feature-accounts" },
  { n: "02", icon: ArrowUpRight, title: "له وعليه", text: "سجّل المستحقات والدفعات الداخلة والخارجة بتصنيف واضح يسهّل مراجعة كل حساب.", className: "feature-dues" },
  { n: "03", icon: BarChart3, title: "عملتان مستقلتان", text: "تابع الليرة السورية والدولار كلٌّ على حدة، دون دمج أرصدتهما تلقائياً.", className: "feature-currency" },
  { n: "04", icon: Cloud, title: "مزامنة سحابية", text: "تابع مساحة عملك عبر أجهزتك، مع عضويات وصلاحيات لتنظيم التعاون.", className: "feature-cloud" },
  { n: "05", icon: FileDown, title: "تقارير قابلة للتصدير", text: "جهّز ملخصات وتقارير PDF وصور PNG لمراجعة الحسابات ومشاركتها.", className: "feature-reports" },
  { n: "06", icon: Moon, title: "تخصيص الواجهة", text: "سمات متعددة وإعدادات تساعدك على ضبط تجربة الاستخدام حسب تفضيلاتك.", className: "feature-themes" },
];

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="landing-page min-h-screen overflow-hidden bg-[#101114] text-[#f6f3f0]" dir="rtl">
      <div className="landing-grain" aria-hidden="true" />
      <header className="landing-header sticky top-0 z-50 border-b border-white/[.07] bg-[#101114]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[78px] w-[calc(100%_-_40px)] max-w-[1180px] items-center justify-between">
          <a href={APP_BASE_PATH} className="flex items-center gap-3" aria-label="Aleppo Center Cash">
            <img src={`${APP_BASE_PATH}redro-mark.svg`} alt="Redro" className="h-10 w-10 rounded-xl" />
            <span className="h-7 w-px bg-white/15" />
            <span className="text-sm font-extrabold tracking-tight">Aleppo Center <b className="text-[#ef555b]">Cash</b></span>
          </a>
          <nav className={`landing-nav ${menuOpen ? "is-open" : ""}`} aria-label="التنقل الرئيسي">
            <a href="#features" onClick={closeMenu}>المميزات</a>
            <a href="#workflow" onClick={closeMenu}>كيف يعمل</a>
            <a href="#platforms" onClick={closeMenu}>المنصات</a>
            <a href="#security" onClick={closeMenu}>الخصوصية</a>
            <a href={APP_BASE_PATH} className="landing-nav-cta" onClick={closeMenu}>افتح التطبيق <ArrowLeft size={15} /></a>
          </nav>
          <button className="landing-menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"} aria-expanded={menuOpen}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      <main>
        <section className="landing-hero relative mx-auto grid min-h-[690px] w-[calc(100%_-_40px)] max-w-[1180px] items-center gap-12 py-24 lg:grid-cols-2">
          <motion.div className="relative z-10" variants={stagger} initial="hidden" animate="visible">
            <motion.div variants={reveal} className="mb-7 flex items-center gap-3 text-xs text-white/65">
              <span className="h-2 w-2 rounded-full bg-[#ed4b52] shadow-[0_0_18px_#ed4b52]" />
              منتج من Redro · إدارة مالية يومية
            </motion.div>
            <motion.h1 variants={reveal} className="max-w-[650px] text-[clamp(3.2rem,7vw,5.7rem)] font-black leading-[1.24] tracking-[-.065em]">
              كل حساباتك،<br /><span className="landing-gradient-text">بصورة أوضح.</span>
            </motion.h1>
            <motion.p variants={reveal} className="mt-6 max-w-[520px] text-sm leading-[2.15] text-white/60 sm:text-base">
              تابع حسابات العملاء والدفعات المستحقة لك أو عليك، وافصل أرصدة الليرة السورية عن الدولار، ضمن مساحة عمل متزامنة بين أجهزتك.
            </motion.p>
            <motion.div variants={reveal} className="mt-8 flex flex-wrap items-center gap-3">
              <a href={APP_BASE_PATH} className="landing-primary-button">ابدأ باستخدام التطبيق <ArrowLeft size={17} /></a>
              <a href="#features" className="landing-secondary-button">اكتشف المميزات <ArrowDown size={16} /></a>
            </motion.div>
            <motion.div variants={reveal} className="mt-12 flex items-center gap-3 text-xs text-white/55">
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[.04]"><img src={`${APP_BASE_PATH}redro-mark.svg`} alt="" className="h-7 w-7 rounded-md" /></span>
              <span><b className="block text-white/85">Aleppo Center Cash</b><span>حل عملي لتنظيم الحسابات اليومية</span></span>
            </motion.div>
          </motion.div>

          <Reveal className="landing-hero-visual relative mx-auto flex min-h-[490px] w-full items-center justify-center">
            <div className="landing-visual-glow" />
            <div className="landing-orbit landing-orbit-one" />
            <div className="landing-orbit landing-orbit-two" />
            <TiltCard className="landing-dashboard relative z-10 w-full max-w-[480px] overflow-hidden rounded-2xl text-[#26262c]">
              <div className="flex h-14 items-center border-b border-black/5 bg-white px-5">
                <div className="flex items-center gap-2 text-xs font-extrabold"><span className="grid h-7 w-7 place-items-center rounded-lg bg-[#d9343e] text-white">R</span> مركز حلب</div>
                <span className="mr-auto flex items-center gap-2 text-[10px] text-emerald-700"><i className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> مساحة العمل</span>
              </div>
              <div className="bg-[#f4f3f0] p-5 sm:p-6">
                <div className="mb-5 flex items-center justify-between"><div><small className="text-[10px] text-black/40">ملخص الحسابات</small><h2 className="text-xl font-black">نظرة عامة</h2></div><span className="rounded-md border border-black/10 px-3 py-1 text-[10px]">اليوم</span></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="relative overflow-hidden rounded-xl bg-[#25262d] p-4 text-white"><span className="text-[9px] text-white/60">إجمالي الأرصدة · ل.س</span><strong className="my-2 block text-xl font-black">2,450,000</strong><small className="text-[9px] text-emerald-300">ملخص توضيحي</small><i className="absolute -bottom-12 -left-7 h-28 w-28 rounded-full border border-white/10" /></div>
                  <div className="rounded-xl border border-black/5 bg-white p-4"><span className="text-[9px] text-black/45">إجمالي الأرصدة · USD</span><strong className="my-2 block text-xl font-black">$ 1,280</strong><small className="text-[9px] text-black/40">حساب مستقل</small></div>
                </div>
                <div className="mb-2 mt-6 flex items-center justify-between text-[10px] font-bold"><span>آخر الحركات</span><span className="font-normal text-black/35">سجل توضيحي</span></div>
                {[
                  ["↓", "دفعة من أحمد", "له · ليرة سورية", "+ 250,000", "text-emerald-700"],
                  ["↑", "حساب متجر النور", "عليه · دولار", "$ 120", "text-[#3e4148]"],
                  ["↔", "تسوية حساب", "حركة حساب · ليرة سورية", "85,000", "text-[#3e4148]"],
                ].map(([symbol, title, detail, amount, color]) => (
                  <div key={title} className="flex items-center gap-3 border-b border-black/[.06] py-3 last:border-0">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#e8e8e8] text-sm">{symbol}</span>
                    <span className="min-w-0 flex-1"><b className="block text-[10px]">{title}</b><small className="text-[9px] text-black/40">{detail}</small></span>
                    <b className={`text-[10px] ${color}`}>{amount}</b>
                  </div>
                ))}
                <div className="mt-3 flex justify-between text-[8px] text-black/35"><span>● مزامنة مساحة العمل</span><span>بيانات تجريبية للعرض</span></div>
              </div>
            </TiltCard>
            <div className="landing-float-card landing-float-top"><span className="grid h-9 w-9 place-items-center rounded-lg bg-red-500/15 text-lg text-red-300">↗</span><span><b>له / عليه</b><small>تصنيف واضح للحركات</small></span></div>
            <div className="landing-float-card landing-float-bottom"><span className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-lg">◎</span><span><b>عملتان مستقلتان</b><small>SYP + USD</small></span></div>
          </Reveal>
          <div className="landing-hero-foot"><span>وضوح في التفاصيل. تحكم في الحسابات.</span><span>مرّر للاستكشاف ↓</span></div>
        </section>

        <section className="landing-stats border-y border-white/[.07] bg-white/[.025]">
          <div className="mx-auto grid w-[calc(100%_-_40px)] max-w-[1180px] grid-cols-2 gap-7 py-7 md:grid-cols-4">
            {[["له / عليه", "تتبّع الدفعات"], ["SYP + USD", "فصل العملات"], ["Cloud", "مزامنة مساحة العمل"], ["Multi-device", "أجهزتك المختلفة"]].map(([value, label]) => <Reveal key={value}><b className="block text-lg font-black">{value}</b><span className="text-[10px] text-white/45">{label}</span></Reveal>)}
          </div>
        </section>

        <section id="features" className="mx-auto w-[calc(100%_-_40px)] max-w-[1180px] py-24 sm:py-32">
          <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <Reveal><span className="landing-eyebrow">الأدوات الأساسية</span><h2 className="mt-5 text-4xl font-black leading-tight tracking-[-.05em] sm:text-6xl">إدارة يومية،<br /><span className="landing-gradient-text">دون تشتيت.</span></h2></Reveal>
            <Reveal className="max-w-sm text-xs leading-8 text-white/55">كل ما تحتاجه لمتابعة حسابات العملاء وحركة الدفعات، في تجربة واحدة تجمع بين البساطة والتنظيم.</Reveal>
          </div>
          <motion.div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.12 }}>
            {features.map(({ n, icon: Icon, title, text, className }) => (
              <motion.div key={n} variants={reveal} className={className}>
                <TiltCard className="landing-feature-card h-full min-h-[255px] rounded-2xl border border-white/[.08] p-6 transition-colors">
                  <div className="flex items-center justify-between text-[10px] text-white/40"><span>{n} / FEATURE</span><Icon size={20} className="text-[#f05a60]" /></div>
                  <h3 className="mt-9 text-xl font-extrabold">{title}</h3>
                  <p className="mt-3 max-w-[310px] text-xs leading-7 text-white/55">{text}</p>
                  <span className="landing-card-arrow"><ArrowUpRight size={17} /></span>
                </TiltCard>
              </motion.div>
            ))}
          </motion.div>
        </section>

        <section id="workflow" className="border-y border-white/[.07] bg-[#17191e] py-24 sm:py-28">
          <div className="mx-auto grid w-[calc(100%_-_40px)] max-w-[1180px] gap-12 lg:grid-cols-[.85fr_1.15fr] lg:gap-24">
            <Reveal><span className="landing-eyebrow">طريقة العمل</span><h2 className="mt-5 text-4xl font-black leading-tight tracking-[-.05em] sm:text-6xl">من الحركة اليومية<br />إلى <span className="landing-gradient-text">صورة مرتبة.</span></h2><p className="mt-5 max-w-sm text-xs leading-8 text-white/55">سير عمل مباشر يساعدك على تسجيل الدفعات ومراجعة الأرصدة دون تعقيد.</p><a href={APP_BASE_PATH} className="mt-7 inline-flex items-center gap-4 text-xs font-bold text-[#ff777c]">انتقل إلى التطبيق <ArrowLeft size={17} /></a></Reveal>
            <div className="border-t border-white/10">
              {[
                ["01", "أنشئ حساب العميل", "أضف الحساب واحتفظ بتفاصيله ضمن مساحة العمل."],
                ["02", "سجّل الحركة", "حدد نوع الحركة: له أو عليه، واختر العملة المناسبة."],
                ["03", "راجع وشارك", "تابع الرصيد وسجل الحساب، واستخرج تقريراً عند الحاجة."],
              ].map(([n, title, description]) => <Reveal key={n}><div className="grid grid-cols-[42px_1fr_24px] items-center gap-4 border-b border-white/10 py-7"><span className="text-xs text-[#f05a60]">{n}</span><span><b className="block text-sm">{title}</b><small className="mt-2 block text-[10px] leading-6 text-white/45">{description}</small></span><ArrowDown size={17} className="text-white/35" /></div></Reveal>)}
            </div>
          </div>
        </section>

        <section id="platforms" className="mx-auto grid w-[calc(100%_-_40px)] max-w-[1180px] items-center gap-12 py-24 sm:py-32 lg:grid-cols-2">
          <Reveal><span className="landing-eyebrow">أينما تعمل</span><h2 className="mt-5 text-4xl font-black leading-tight tracking-[-.05em] sm:text-6xl">تجربة واحدة،<br /><span className="landing-gradient-text">أكثر من جهاز.</span></h2><p className="mt-5 max-w-lg text-xs leading-8 text-white/55">افتح التطبيق عبر الويب، أو استخدم تطبيق Android ونسخة Windows. تعتمد تطبيقات الأجهزة على واجهة الويب المستضافة لتصل التحديثات دون الحاجة إلى إعادة تثبيت كل مرة.</p><div className="mt-8 flex flex-wrap gap-5 text-xs font-bold"><a href={APP_BASE_PATH} className="border-b border-red-400/60 pb-2">نسخة الويب ↗</a><a href="https://github.com/mhamedshasho/aleppo-center-cash/releases" target="_blank" rel="noreferrer" className="border-b border-red-400/60 pb-2">التنزيلات والإصدارات ↗</a></div></Reveal>
          <Reveal className="landing-device-art relative mx-auto h-[330px] w-full max-w-[510px]">
            <div className="landing-device-ring" /><div className="landing-laptop"><div className="landing-laptop-top"><i /><i /><i /></div><div className="landing-laptop-screen"><div /><div /><div /></div></div><div className="landing-phone"><span /><i /><i /><i /></div><span className="landing-device-label label-web">WEB</span><span className="landing-device-label label-android">ANDROID</span><span className="landing-device-label label-windows">WINDOWS</span>
          </Reveal>
        </section>

        <section id="security" className="border-y border-white/[.07] bg-[#17191e] py-24 sm:py-28">
          <div className="mx-auto grid w-[calc(100%_-_40px)] max-w-[1180px] items-center gap-10 lg:grid-cols-[.7fr_1.3fr] lg:gap-20">
            <Reveal className="flex items-center justify-center"><div className="landing-security-mark"><ShieldCheck size={52} /></div></Reveal>
            <Reveal><span className="landing-eyebrow">بياناتك ومساحة عملك</span><h2 className="mt-5 text-4xl font-black leading-tight tracking-[-.05em] sm:text-6xl">تنظيم سحابي،<br /><span className="landing-gradient-text">وضوابط واضحة.</span></h2><p className="mt-5 max-w-2xl text-xs leading-8 text-white/55">يعتمد التطبيق على Supabase Auth وPostgreSQL، مع عضوية مساحة العمل وسياسات وصول على مستوى الصفوف (RLS). كما تتوفر أدوات للنسخ والاستعادة، بما فيها ملفات استعادة مشفرة محلياً.</p><div className="mt-7 flex flex-wrap gap-x-7 gap-y-3 text-[10px] text-white/75"><span className="flex items-center gap-2"><Check size={14} className="text-[#f05a60]" /> صلاحيات مرتبطة بعضوية مساحة العمل</span><span className="flex items-center gap-2"><Check size={14} className="text-[#f05a60]" /> مزامنة عبر Supabase</span><span className="flex items-center gap-2"><Check size={14} className="text-[#f05a60]" /> ملفات استعادة مشفرة AES-GCM</span></div><small className="mt-5 block text-[9px] text-white/35">لا يصف Redro هذه البنية بأنها تشفير شامل من طرف إلى طرف.</small></Reveal>
          </div>
        </section>

        <section className="relative mx-auto overflow-hidden px-5 py-28 text-center sm:py-36">
          <div className="landing-cta-glow" />
          <Reveal><span className="landing-eyebrow justify-center">ALEPPO CENTER CASH · A REDRO PRODUCT</span><h2 className="relative mt-7 text-4xl font-black leading-tight tracking-[-.06em] sm:text-7xl">رتّب حساباتك.<br /><span className="landing-gradient-text">وخلّ الصورة أوضح.</span></h2><p className="relative mt-5 text-xs text-white/50">ابدأ من مساحة عملك، وتابع الحسابات والدفعات من واجهة واحدة.</p><a href={APP_BASE_PATH} className="landing-primary-button relative mt-8 inline-flex">افتح Aleppo Center Cash <ArrowLeft size={17} /></a></Reveal>
        </section>
      </main>
      <footer className="mx-auto flex w-[calc(100%_-_40px)] max-w-[1180px] flex-wrap items-center justify-between gap-4 border-t border-white/[.08] py-6 text-[10px] text-white/40"><span>© {new Date().getFullYear()} Redro. جميع الحقوق محفوظة.</span><a href="https://github.com/mhamedshasho/aleppo-center-cash" target="_blank" rel="noreferrer" className="hover:text-white">المستودع على GitHub ↗</a></footer>
    </div>
  );
}
