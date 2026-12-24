import {
  supabase,
  isSupabaseConfigured,
  getSupabaseSession,
  signInWithPassword,
  signUpWithPassword,
  signOutSupabase,
} from "./supabase";

export const neonClient = supabase;
export const isNeonConfigured = isSupabaseConfigured;
export const getNeonSession = getSupabaseSession;
export const signOutNeon = signOutSupabase;
export type NeonSession = Awaited<ReturnType<typeof getSupabaseSession>>;

export function onNeonAuthStateChange(
  callback: (event: string, session: NeonSession) => void,
) {
  if (!supabase) {
    return { data: { subscription: { unsubscribe: () => undefined } } };
  }
  return supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
}

export async function verifyNeonEmailOtp(email: string, token: string) {
  if (!supabase) throw new Error("Supabase غير مهيأ بعد");
  return supabase.auth.verifyOtp({ email, token, type: "email" });
}

export async function resendNeonEmailVerification(email: string) {
  if (!supabase) throw new Error("Supabase غير مهيأ بعد");
  return supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: window.location.origin + "/" },
  });
}

export async function refreshNeonSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.refreshSession();
  if (error) throw error;
  return data.session;
}

export { signInWithPassword, signUpWithPassword };
