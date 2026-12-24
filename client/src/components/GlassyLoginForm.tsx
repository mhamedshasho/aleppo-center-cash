import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import "./GlassyLoginForm.css";

export type GlassyAuthMode = "login" | "signup";

type GlassyLoginFormProps = {
  mode: GlassyAuthMode;
  onModeChange: (mode: GlassyAuthMode) => void;
  email: string;
  onEmailChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  busy?: boolean;
  awaitingEmailVerification?: boolean;
  verificationCode?: string;
  onVerificationCodeChange?: (value: string) => void;
  onSubmit: () => void;
  onVerifyEmail?: () => void;
  onResendVerification?: () => void;
  onBackFromVerification?: () => void;
};

export default function GlassyLoginForm({
  mode,
  onModeChange,
  email,
  onEmailChange,
  password,
  onPasswordChange,
  busy = false,
  awaitingEmailVerification = false,
  verificationCode = "",
  onVerificationCodeChange,
  onSubmit,
  onVerifyEmail,
  onResendVerification,
  onBackFromVerification,
}: GlassyLoginFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isSignup = mode === "signup";

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (awaitingEmailVerification) onVerifyEmail?.();
    else onSubmit();
  };

  return (
    <main className="glass-login" dir="rtl" aria-label="تسجيل الدخول إلى مركز حلب للحسابات">
      <div className="glass-login__backdrop" aria-hidden="true">
        <span className="glass-login__shard glass-login__shard--one" />
        <span className="glass-login__shard glass-login__shard--two" />
        <span className="glass-login__shard glass-login__shard--three" />
        <span className="glass-login__shard glass-login__shard--four" />
        <span className="glass-login__shard glass-login__shard--five" />
      </div>

      <section className="glass-login__stage" aria-labelledby="glass-login-title">
        <header className="glass-login__intro">
          <p className="glass-login__brand">REDRO <span>مركز حلب للحسابات</span></p>
          <h1 id="glass-login-title">تسجيل الدخول الزجاجي</h1>
          <p className="glass-login__edition">V2</p>
        </header>

        <section className={`glass-login__card ${isSignup ? "is-signup" : "is-login"}`} aria-label={awaitingEmailVerification ? "تأكيد البريد الإلكتروني" : isSignup ? "إنشاء حساب" : "تسجيل الدخول"}>
          <div className="glass-login__form-panel" key={awaitingEmailVerification ? "verify" : `form-${mode}`}>
            <div className="glass-login__form-head">
              <h2>{awaitingEmailVerification ? "تأكيد البريد الإلكتروني" : isSignup ? "إنشاء حساب" : "تسجيل الدخول"}</h2>
              {isSignup && !awaitingEmailVerification && <p>أنشئ حسابك للوصول إلى مساحة العمل.</p>}
              {awaitingEmailVerification && <p>أدخل رمز التحقق المكوّن من 6 أرقام المرسل إلى بريدك.</p>}
            </div>

            <form className="glass-login__form" onSubmit={submit}>
              {awaitingEmailVerification ? (
                <label className="glass-login__field">
                  <span className="glass-login__sr-only">رمز التحقق</span>
                  <span className="glass-login__input-wrap">
                    <Mail aria-hidden="true" />
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={verificationCode}
                      onChange={(event) => onVerificationCodeChange?.(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="رمز التحقق"
                      aria-label="رمز التحقق"
                      dir="ltr"
                      required
                    />
                  </span>
                </label>
              ) : (
                <>
                  <label className="glass-login__field">
                    <span className="glass-login__sr-only">البريد الإلكتروني</span>
                    <span className="glass-login__input-wrap">
                      <Mail aria-hidden="true" />
                      <input type="email" autoComplete="email" inputMode="email" value={email} onChange={(event) => onEmailChange(event.target.value)} placeholder="البريد الإلكتروني" aria-label="البريد الإلكتروني" dir="ltr" required />
                    </span>
                  </label>
                  <label className="glass-login__field">
                    <span className="glass-login__sr-only">كلمة المرور</span>
                    <span className="glass-login__input-wrap">
                      <LockKeyhole aria-hidden="true" />
                      <input type={showPassword ? "text" : "password"} autoComplete={isSignup ? "new-password" : "current-password"} value={password} onChange={(event) => onPasswordChange(event.target.value)} placeholder="كلمة المرور (8 محارف على الأقل)" aria-label="كلمة المرور" dir="ltr" minLength={8} required />
                      <button className="glass-login__icon-button" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} aria-pressed={showPassword}>
                        {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                      </button>
                    </span>
                  </label>
                </>
              )}

              <button className="glass-login__submit" type="submit" disabled={busy || (awaitingEmailVerification && verificationCode.length !== 6)}>
                <span>{busy ? "جارٍ المعالجة…" : awaitingEmailVerification ? "تأكيد البريد الإلكتروني" : isSignup ? "إنشاء حساب" : "تسجيل الدخول"}</span>
                {busy ? <LoaderCircle className="glass-login__spinner" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
              </button>
            </form>

            {awaitingEmailVerification ? (
              <div className="glass-login__switch-line glass-login__verification-links">
                <button type="button" onClick={onResendVerification} disabled={busy}>إعادة إرسال رمز التحقق</button>
                <button type="button" onClick={onBackFromVerification}>العودة إلى تسجيل الدخول</button>
              </div>
            ) : (
              <p className="glass-login__switch-line">
                {isSignup ? "لديك حساب بالفعل؟ " : "ليس لديك حساب؟ "}
                <button type="button" onClick={() => onModeChange(isSignup ? "login" : "signup")}>{isSignup ? "تسجيل الدخول" : "إنشاء حساب"}</button>
              </p>
            )}
            <p className="glass-login__security"><ShieldCheck aria-hidden="true" size={14} /> دخول آمن عبر Neon</p>
          </div>

          <aside className="glass-login__welcome-panel">
            <span className="glass-login__welcome-kicker">مساحة عملك، في مكان واحد</span>
            <h2>{isSignup ? <>أهلاً<br />بك!</> : <>أهلاً<br />بعودتك!</>}</h2>
            <p>{isSignup ? "ابدأ باستخدام مساحة العمل المشتركة." : "أدخل بياناتك لمتابعة العمل في مساحة الحسابات."}</p>
            {!awaitingEmailVerification && (
              <button className="glass-login__welcome-button" type="button" onClick={() => onModeChange(isSignup ? "login" : "signup")}>
                {isSignup ? "العودة لتسجيل الدخول" : "إنشاء حساب"}<ArrowRight aria-hidden="true" size={16} />
              </button>
            )}
            <span className="glass-login__panel-caption">مركز حلب للحسابات <span>•</span> REDRO</span>
          </aside>
        </section>
      </section>
      <footer className="glass-login__page-footer">REDRO مركز حلب للحسابات <span>© 2026</span></footer>
    </main>
  );
}
