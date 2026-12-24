import { getNeonSession } from "@/lib/neonClient";

type TelegramApiOptions = Omit<RequestInit, "headers"> & {
  headers?: HeadersInit;
};

/**
 * Calls the same-origin Telegram API with the signed-in Neon access token.
 * The token is only sent as a short-lived Bearer credential; Telegram session
 * material is never read or stored by this client helper.
 */
export async function telegramApi<T>(
  path: string,
  options: TelegramApiOptions = {},
): Promise<T> {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("Telegram API paths must be same-origin absolute paths");
  }

  const sessionData = await getNeonSession() as {
    session?: { token?: string; access_token?: string };
  } | null;
  const token = sessionData?.session?.token ?? sessionData?.session?.access_token;
  if (!token) throw new Error("سجّل الدخول إلى حساب التطبيق أولاً.");

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: "same-origin",
  });

  const payload = await response.json().catch(() => null) as
    | (T & { error?: string; message?: string })
    | null;

  if (!response.ok) {
    throw new Error(payload?.error ?? payload?.message ?? `Telegram API failed (${response.status})`);
  }
  return payload as T;
}
