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
  const shouldReduceMotion = useReducedMotion();
  const isSignup = mode === "signup";

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (awaitingEmailVerification) onVerifyEmail?.();
    else onSubmit();
  };

  return (
    <main className="glassy-auth-scene">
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
        aria-label="Redro account access"
      >
        <div className="glassy-auth-panel glassy-form-panel">
          <div className="glassy-brand">
            <span className="glassy-brand-mark">A</span>
            <span className="glassy-brand-name">REDRO <small>ALEPPO CENTER CASH</small></span>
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
                <span>{isSignup ? "WELCOME TO REDRO" : "HELLO, FRIEND!"}</span>
                <p>{isSignup ? "Your workspace is just a step away." : "Your workspace, connected."}</p>
              </div>
              <div className="glassy-kicker"><ShieldCheck size={13} /> SECURE ACCOUNT ACCESS</div>
              <h1 className="glassy-heading">{awaitingEmailVerification ? "Verify email" : isSignup ? "Create account" : "Login"}</h1>
              <p className="glassy-description">
                {awaitingEmailVerification
                  ? "Enter the 6-digit verification code sent to your email address."
                  : isSignup
                    ? "Create your account to access your shared workspace."
                    : "Welcome back. Sign in to continue to your workspace."}
              </p>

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
                      placeholder="Verification code"
                      aria-label="Verification code"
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
                        placeholder="Username / Email"
                        aria-label="Username or email"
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
                        placeholder="Password (8 characters minimum)"
                        aria-label="Password"
                        dir="ltr"
                        minLength={8}
                        required
                      />
                      <button
                        type="button"
                        className="glassy-eye-button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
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
                  {awaitingEmailVerification ? "Verify email" : isSignup ? "Create account" : "Login"}
                  {!busy && <ArrowRight size={17} />}
                </motion.button>
              </form>

              {awaitingEmailVerification ? (
                <div className="glassy-auth-footer glassy-verification-footer">
                  <button type="button" onClick={onResendVerification} disabled={busy}>Resend verification code</button>
                  <button type="button" onClick={onBackFromVerification}>Back to login</button>
                </div>
              ) : (
                <>
                  <div className="glassy-auth-footer">
                    <span>{isSignup ? "Already have an account?" : "Don't have an account?"}</span>
                    <button type="button" onClick={() => onModeChange(isSignup ? "login" : "signup")}>
                      {isSignup ? "Login" : "Sign Up"}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="glassy-security-note"><LockKeyhole size={13} /> Authentication protected by Neon</div>
        </div>

        <div className="glassy-auth-panel glassy-welcome-panel">
          <div className="glassy-welcome-orbit glassy-orbit-one" />
          <div className="glassy-welcome-orbit glassy-orbit-two" />
          <div className="glassy-welcome-content">
            <span className="glassy-welcome-icon"><Sparkles size={21} /></span>
            <p className="glassy-welcome-eyebrow">{isSignup ? "GOOD TO HAVE YOU BACK" : "YOUR WORKSPACE, CONNECTED"}</p>
            <h2>{isSignup ? <>WELCOME<br />BACK!</> : <>HELLO,<br />FRIEND!</>}</h2>
            <p className="glassy-welcome-copy">{isSignup ? "Already part of the team? Sign in and continue where you left off." : "Enter your personal details and start your journey with us."}</p>
            <motion.button
              type="button"
              className="glassy-outline-button"
              onClick={() => onModeChange(isSignup ? "login" : "signup")}
              whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
              whileTap={shouldReduceMotion ? undefined : { scale: .99 }}
            >
              {isSignup ? "Back to Login" : "Create Account"} <ArrowRight size={16} />
            </motion.button>
          </div>
          <div className="glassy-panel-caption">ALEPPO CENTER CASH <span>•</span> REDRO</div>
        </div>
        <div className="glassy-center-reflection" aria-hidden="true" />
      </motion.section>
      <footer className="glassy-page-footer">REDRO ALEPPO CENTER CASH <span>© 2026</span></footer>
    </main>
  );
}
