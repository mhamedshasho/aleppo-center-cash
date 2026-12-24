import { useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";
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
  emailLinkVerification?: boolean;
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
  emailLinkVerification = false,
  verificationCode = "",
  onVerificationCodeChange,
  onSubmit,
  onVerifyEmail,
  onResendVerification,
  onBackFromVerification,
}: GlassyLoginFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const isSignup = mode === "signup";

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (awaitingEmailVerification && !emailLinkVerification) onVerifyEmail?.();
    else if (!awaitingEmailVerification) onSubmit();
  };

  return (
    <main className="glassy-auth-scene" dir="rtl">
      <div className="glassy-auth-backdrop" aria-hidden="true">
        <div className="glassy-poly glassy-poly-one" />
        <div className="glassy-poly glassy-poly-two" />
        <div className="glassy-poly glassy-poly-three" />
        <div className="glassy-poly glassy-poly-four" />
        <div className="glassy-backdrop-vignette" />
      </div>

      <motion.section
        className="glassy-auth-card"
        initial={shouldReduceMotion ? false : { opacity: 0, y: 22, scale: .985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={shouldReduceMotion ? { duration: 0 } : { duration: .55, ease: [.22, 1, .36, 1] }}
        aria-label="تسجيل الدخول إلى حساب REDRO"
      >
        <div className="glassy-auth-panel glassy-form-panel">
          <div className="glassy-brand">
            <span className="glassy-brand-mark">A</span>
            <span className="glassy-brand-name">REDRO <small>مركز حلب للحسابات</small></span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={awaitingEmailVerification ? "verify" : mode}
              className="glassy-form-content"
              initial={{ opacity: 0, x: -9 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 9 }}
              transition={{ duration: .18 }}
            >
              <div className="glassy-mobile-welcome" aria-hidden="true">
                <span>{isSignup ? "مرحباً بك في REDRO" : "مرحباً بعودتك"}</span>
                <p>{isSignup ? "مساحة عملك أصبحت أقرب بخطوة واحدة." : "مساحة عملك، متصلة وآمنة."}</p>
              </div>
              <div className="glassy-kicker"><ShieldCheck size={13} /> دخول آمن إلى حسابك</div>
              <h1 className="glassy-heading">{awaitingEmailVerification ? "تأكيد البريد الإلكتروني" : isSignup ? "إنشاء حساب" : "تسجيل الدخول"}</h1>
              <p className="glassy-description">
                {awaitingEmailVerification
                  ? (emailLinkVerification ? "افتح رسالة التأكيد التي أرسلناها إلى بريدك الإلكتروني واضغط على الرابط لتفعيل حسابك." : "أدخل رمز التحقق المكوّن من 6 أرقام والمرسل إلى بريدك الإلكتروني.")
                  : isSignup
                    ? "أنشئ حسابك للوصول إلى مساحة العمل المشتركة."
                    : "أهلاً بعودتك. سجّل الدخول للمتابعة إلى مساحة عملك."}
              </p>

              {awaitingEmailVerification && emailLinkVerification ? (
                <div className="glassy-verification-message" role="status">
                  <span className="glassy-verification-icon"><Mail size={20} /></span>
                  <p>أرسلنا رسالة تأكيد إلى هذا البريد. افتحها واضغط رابط التأكيد، ثم ارجع إلى التطبيق وسجّل الدخول.</p>
                  <strong dir="ltr">{email}</strong>
                </div>
              ) : (
              <form className="glassy-auth-form" onSubmit={submit}>
                {awaitingEmailVerification ? (
                  <label className="glassy-field">
                    <span className="glassy-field-icon"><Mail size={17} /></span>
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
                    />
                  </label>
                ) : (
                  <>
                    <label className="glassy-field">
                      <span className="glassy-field-icon"><UserRound size={17} /></span>
                      <input
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => onEmailChange(event.target.value)}
                        placeholder="البريد الإلكتروني"
                        aria-label="البريد الإلكتروني"
                        dir="ltr"
                        required
                      />
                    </label>
                    <label className="glassy-field">
                      <span className="glassy-field-icon"><LockKeyhole size={17} /></span>
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete={isSignup ? "new-password" : "current-password"}
                        value={password}
                        onChange={(event) => onPasswordChange(event.target.value)}
                        placeholder="كلمة المرور (8 محارف على الأقل)"
                        aria-label="كلمة المرور"
                        dir="ltr"
                        minLength={8}
                        required
                      />
                      <button
                        type="button"
                        className="glassy-eye-button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                        aria-pressed={showPassword}
                      >{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                    </label>
                  </>
                )}

                <motion.button
                  type="submit"
                  className="glassy-primary-button"
                  whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: .99 }}
                  disabled={busy || (awaitingEmailVerification && verificationCode.length !== 6)}
                >
                  {busy ? <LoaderCircle className="glassy-spinner" size={17} /> : null}
                  {awaitingEmailVerification ? "تأكيد البريد الإلكتروني" : isSignup ? "إنشاء حساب" : "تسجيل الدخول"}
                  {!busy && <ArrowRight size={17} />}
                </motion.button>
              </form>
              )}

              {awaitingEmailVerification ? (
                <div className="glassy-auth-footer glassy-verification-footer">
                  <button type="button" onClick={onResendVerification} disabled={busy}>{emailLinkVerification ? "إعادة إرسال رسالة التأكيد" : "إعادة إرسال رمز التحقق"}</button>
                  <button type="button" onClick={onBackFromVerification}>العودة إلى تسجيل الدخول</button>
                </div>
              ) : (
                <>
                  <div className="glassy-auth-footer">
                    <span>{isSignup ? "لديك حساب بالفعل؟" : "ليس لديك حساب؟"}</span>
                    <button type="button" onClick={() => onModeChange(isSignup ? "login" : "signup")}>
                      {isSignup ? "تسجيل الدخول" : "إنشاء حساب"}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="glassy-security-note"><LockKeyhole size={13} /> تسجيل الدخول محمي عبر Supabase</div>
        </div>

        <div className="glassy-auth-panel glassy-welcome-panel">
          <div className="glassy-welcome-orbit glassy-orbit-one" />
          <div className="glassy-welcome-orbit glassy-orbit-two" />
          <div className="glassy-welcome-content">
            <span className="glassy-welcome-icon"><Sparkles size={21} /></span>
            <p className="glassy-welcome-eyebrow">{isSignup ? "سعداء بعودتك" : "مساحة عملك، في مكان واحد"}</p>
            <h2>{isSignup ? <>أهلاً<br />بعودتك!</> : <>أهلاً<br />بك!</>}</h2>
            <p className="glassy-welcome-copy">{isSignup ? "هل لديك حساب بالفعل؟ سجّل الدخول وتابع عملك." : "أدخل بياناتك للبدء باستخدام مساحة عملك."}</p>
            <motion.button
              type="button"
              className="glassy-outline-button"
              onClick={() => onModeChange(isSignup ? "login" : "signup")}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
              whileTap={shouldReduceMotion ? undefined : { scale: .99 }}
            >
              {isSignup ? "العودة لتسجيل الدخول" : "إنشاء حساب"} <ArrowRight size={16} />
            </motion.button>
          </div>
          <div className="glassy-panel-caption">مركز حلب للحسابات <span>•</span> REDRO</div>
        </div>
        <div className="glassy-center-reflection" aria-hidden="true" />
      </motion.section>
      <footer className="glassy-page-footer">REDRO مركز حلب للحسابات <span>© 2026</span></footer>
    </main>
  );
}
