import { useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import "./glass-login-implant.css";

export type GlassyAuthMode = "login" | "signup";
type Props = {
  mode: GlassyAuthMode;
  onModeChange: (mode: GlassyAuthMode) => void;
  email: string;
  onEmailChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  busy?: boolean;
  awaitingEmailVerification?: boolean;
  emailLinkVerification?: boolean;
  verificationCode?: string;
  onVerificationCodeChange?: (value: string) => void;
  onSubmit: () => void;
  onVerifyEmail?: () => void;
  onResendVerification?: () => void;
  onBackFromVerification?: () => void;
};

export default function GlassyLoginForm(props: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const isSignup = props.mode === "signup";
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (props.awaitingEmailVerification && !props.emailLinkVerification) props.onVerifyEmail?.();
    else if (!props.awaitingEmailVerification) props.onSubmit();
  };

  return (
    <main className="glass-implant" dir="rtl">
      <div className="glass-implant__ambient" aria-hidden="true"><i /><i /><i /></div>
      <section className="glass-implant__stage">
        <header className="glass-implant__heading">
          <div className="glass-implant__brand"><span className="glass-implant__brand-mark">R</span><span>REDRO <small>ALEPPO CENTER CASH</small></span></div>
          <div className="glass-implant__edition">SECURE WORKSPACE <b>V2</b></div>
        </header>
        <div className="glass-implant__card">
          <section className="glass-implant__form-panel">
            <div className="glass-implant__eyebrow"><ShieldCheck size={14} /> {props.awaitingEmailVerification ? "تحقق آمن" : "بوابة الوصول الآمن"}</div>
            <h1>{props.awaitingEmailVerification ? "تأكيد البريد" : isSignup ? "إنشاء حساب" : "تسجيل الدخول"}</h1>
            <p className="glass-implant__intro">{props.awaitingEmailVerification ? "أكمل تأكيد بريدك الإلكتروني للمتابعة." : isSignup ? "أنشئ حسابك للوصول إلى مساحة عملك." : "أهلاً بعودتك. سجّل الدخول للمتابعة إلى مساحة عملك."}</p>
            {props.awaitingEmailVerification && props.emailLinkVerification ? (
              <div className="glass-implant__verification" role="status"><Mail size={24}/><p>أرسلنا رسالة تأكيد إلى بريدك. افتحها واضغط الرابط ثم ارجع إلى التطبيق.</p><strong dir="ltr">{props.email}</strong></div>
            ) : (
              <form className="glass-implant__form" onSubmit={submit}>
                {props.awaitingEmailVerification ? (
                  <label className="glass-implant__field"><Mail size={17}/><input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={props.verificationCode ?? ""} onChange={e => props.onVerificationCodeChange?.(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="رمز التحقق" aria-label="رمز التحقق" dir="ltr" /></label>
                ) : (
                  <>
                    <label className="glass-implant__field"><UserRound size={17}/><input type="email" autoComplete="email" value={props.email} onChange={e=>props.onEmailChange(e.target.value)} placeholder="البريد الإلكتروني" aria-label="البريد الإلكتروني" dir="ltr" required /></label>
                    <label className="glass-implant__field"><LockKeyhole size={17}/><input type={showPassword?"text":"password"} autoComplete={isSignup?"new-password":"current-password"} value={props.password} onChange={e=>props.onPasswordChange(e.target.value)} placeholder="كلمة المرور (8 محارف على الأقل)" aria-label="كلمة المرور" dir="ltr" minLength={8} required/><button type="button" className="glass-implant__eye" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?"إخفاء كلمة المرور":"إظهار كلمة المرور"}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></label>
                  </>
                )}
                <button className="glass-implant__submit" type="submit" disabled={props.busy || (props.awaitingEmailVerification && !props.emailLinkVerification && (props.verificationCode ?? "").length!==6)}>
                  {props.busy ? <span className="glass-implant__spinner"/> : <>{props.awaitingEmailVerification ? "تأكيد البريد الإلكتروني" : isSignup ? "إنشاء حساب" : "تسجيل الدخول"} <ArrowLeft size={17}/></>}
                </button>
              </form>
            )}
            {props.awaitingEmailVerification ? (
              <div className="glass-implant__switch"><button type="button" onClick={props.onResendVerification} disabled={props.busy}>إعادة إرسال رسالة التأكيد</button><button type="button" onClick={props.onBackFromVerification}>العودة إلى تسجيل الدخول</button></div>
            ) : (
              <div className="glass-implant__switch"><span>{isSignup ? "لديك حساب بالفعل؟" : "ليس لديك حساب؟"}</span><button type="button" onClick={()=>{setShowPassword(false);props.onModeChange(isSignup?"login":"signup");}}>{isSignup?"تسجيل الدخول":"إنشاء حساب"}</button></div>
            )}
            <div className="glass-implant__security"><LockKeyhole size={13}/> المصادقة وإدارة الجلسات عبر Supabase</div>
          </section>
          <aside className="glass-implant__welcome">
            <div className="glass-implant__orb glass-implant__orb--one"/><div className="glass-implant__orb glass-implant__orb--two"/>
            <div className="glass-implant__welcome-content">
              <span className="glass-implant__spark"><Sparkles size={22}/></span>
              <span className="glass-implant__welcome-kicker">REDRO • WORKSPACE</span>
              <h2>{isSignup ? <>ابدأ<br/>مساحتك.</> : <>أهلاً<br/>بعودتك!</>}</h2>
              <p>{isSignup ? "كل حساباتك ومساحات عملك في مكان واحد، متصلة وآمنة." : "مساحة عملك، بياناتك، وحساباتك في مكان واحد."}</p>
              {!props.awaitingEmailVerification && <button type="button" className="glass-implant__outline" onClick={()=>props.onModeChange(isSignup?"login":"signup")}>{isSignup?"العودة للدخول":"إنشاء حساب"} <ArrowLeft size={15}/></button>}
            </div>
            <div className="glass-implant__caption">ALEPPO CENTER CASH <span>•</span> REDRO</div>
          </aside>
        </div>
        <footer className="glass-implant__footer">اتصال مشفّر • Supabase Auth <span>© 2026 REDRO</span></footer>
      </section>
    </main>
  );
}
