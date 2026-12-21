import { createClient } from "@neon/neon-js";

const databaseUrl =
  (import.meta.env.VITE_NEON_DATABASE_URL as string | undefined) ||
  "https://ep-patient-butterfly-bgfm8hsc.c-9.eu-central-1.aws.neon.tech/neondb";
const neonAuthUrl =
  (import.meta.env.VITE_NEON_AUTH_URL as string | undefined) ||
  "https://ep-patient-butterfly-bgfm8hsc.neonauth.c-9.eu-central-1.aws.neon.tech/neondb/auth";

export const isNeonConfigured = Boolean(databaseUrl && neonAuthUrl);

// Use Neon’s native Better Auth + Data API client. No Supabase project,
// credentials, or Supabase-compatible auth adapter is used.
const baseClient = createClient({
  auth: { url: neonAuthUrl },
  dataApi: { url: databaseUrl },
});

type ChangeEvent = "*" | "INSERT" | "UPDATE" | "DELETE";
type ChangeConfig = { event?: ChangeEvent; schema?: string; table: string; filter?: string };
type ChangePayload = { eventType: "INSERT" | "UPDATE" | "DELETE"; new: Record<string, unknown>; old: Record<string, unknown> };
type Listener = { config: ChangeConfig; callback: (payload: ChangePayload) => void; previous: Map<string, Record<string, unknown>> };
type PollChannel = {
  on: (type: "postgres_changes", config: ChangeConfig, callback: (payload: ChangePayload) => void) => PollChannel;
  subscribe: () => PollChannel;
  stop: () => void;
};

const channels = new Map<PollChannel, () => void>();
const rowKey = (row: Record<string, unknown>) => String(row.id ?? row.workspace_id ?? row.user_id ?? JSON.stringify(row));

function createPollChannel(): PollChannel {
  const listeners: Listener[] = [];
  let timer: ReturnType<typeof setInterval> | undefined;
  let active = false;
  const poll = async (emit: boolean) => {
    for (const listener of listeners) {
      try {
        let query = baseClient.from(listener.config.table).select("*");
        const match = listener.config.filter?.match(/^([a-zA-Z0-9_]+)=eq\.(.+)$/);
        if (match) query = query.eq(match[1], match[2]);
        if (listener.config.table === "audit_log") query = query.order("id", { ascending: false });
        else if (listener.config.table === "accounts" || listener.config.table === "payments") query = query.order("updated_at", { ascending: false });
        const { data, error } = await query.limit(listener.config.table === "audit_log" ? 100 : 250);
        if (error || !Array.isArray(data)) continue;
        const current = new Map<string, Record<string, unknown>>();
        for (const row of data as Record<string, unknown>[]) current.set(rowKey(row), row);
        if (emit) {
          Array.from(current.entries()).forEach(([key, row]) => {
            const previous = listener.previous.get(key);
            const eventType = previous ? "UPDATE" : "INSERT";
            if ((!previous || JSON.stringify(previous) !== JSON.stringify(row)) &&
                (listener.config.event === "*" || listener.config.event === eventType)) {
              listener.callback({ eventType, new: row, old: previous ?? {} });
            }
          });
          Array.from(listener.previous.entries()).forEach(([key, row]) => {
            if (!current.has(key) && (listener.config.event === "*" || listener.config.event === "DELETE")) {
              listener.callback({ eventType: "DELETE", new: {}, old: row });
            }
          });
        }
        listener.previous = current;
      } catch (error) {
        console.warn("[AleppoCenterCash] Neon polling failed", error);
      }
    }
  };
  const channel: PollChannel = {
    on(type, config, callback) {
      if (type === "postgres_changes") listeners.push({ config, callback, previous: new Map() });
      return channel;
    },
    subscribe() {
      if (!active) {
        active = true;
        void poll(false);
        timer = setInterval(() => void poll(true), 5000);
      }
      return channel;
    },
    stop() {
      active = false;
      if (timer) clearInterval(timer);
      timer = undefined;
    },
  };
  channels.set(channel, () => channel.stop());
  return channel;
}

const functions = {
  invoke: async (name: string, options?: { body?: Record<string, unknown> }) => {
    if (name === "push-notification") {
      return { data: null, error: new Error("Remote push delivery is not configured on Neon yet") };
    }
    if (name !== "workspace-backup") {
      return { data: null, error: new Error("Unsupported server function") };
    }
    const body = options?.body ?? {};
    const workspaceId = String(body.workspaceId ?? "");
    const action = String(body.action ?? "");
    const calls: Record<string, { name: string; args: Record<string, unknown> }> = {
      backup: { name: "create_workspace_backup", args: { target_workspace: workspaceId } },
      export: { name: "export_workspace_snapshot", args: { target_workspace: workspaceId } },
      restore: { name: "restore_workspace_backup", args: { target_workspace: workspaceId, candidate_password: body.password } },
      set_password: { name: "set_workspace_restore_password", args: { target_workspace: workspaceId, new_password: body.password } },
      restore_file: { name: "restore_workspace_snapshot", args: { target_workspace: workspaceId, candidate_password: body.password, snapshot: body.snapshot } },
    };
    const call = calls[action];
    if (!call) return { data: null, error: new Error("Unsupported backup action") };
    const { data, error } = await baseClient.rpc(call.name, call.args);
    return { data, error };
  },
};

export const neonClient = Object.assign(baseClient, {
  channel: (_name: string) => createPollChannel(),
  removeChannel: (channel: PollChannel) => {
    channels.get(channel)?.();
    channels.delete(channel);
    return Promise.resolve("ok");
  },
  functions,
});

export async function getNeonSession() {
  const { data } = await baseClient.auth.getSession();
  // Neon Better Auth returns { session, user }. Keep both: user.id is the
  // authenticated identity used by workspace membership and RLS operations.
  return data ?? null;
}

export async function signInWithPassword(email: string, password: string) {
  try {
    const result = await baseClient.auth.signIn.email({ email, password });
    return { data: result.data ?? null, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export async function signUpWithPassword(email: string, password: string) {
  try {
    const result = await baseClient.auth.signUp.email({
      email,
      password,
      name: email.split("@")[0] || "User",
    });
    return { data: result.data ?? null, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export async function verifyNeonEmailOtp(email: string, token: string) {
  try {
    const auth = baseClient.auth as unknown as {
      emailOtp: { verifyEmail: (input: { email: string; otp: string }) => Promise<unknown> };
    };
    const data = await auth.emailOtp.verifyEmail({ email, otp: token });
    return { data, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export async function resendNeonEmailVerification(email: string) {
  try {
    const data = await baseClient.auth.sendVerificationEmail({
      email,
      callbackURL: window.location.origin + "/",
    });
    return { data, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export async function signOutNeon() {
  await baseClient.auth.signOut();
}

export async function refreshNeonSession() {
  return getNeonSession();
}

export type NeonSession = Awaited<ReturnType<typeof getNeonSession>>;

export function onNeonAuthStateChange(callback: (event: string, session: NeonSession) => void) {
  let active = true;
  let previous = "";
  const checkSession = async (initial = false) => {
    if (!active) return;
    try {
      const session = await getNeonSession();
      const signature = session ? JSON.stringify(session) : "";
      if (initial || signature !== previous) {
        previous = signature;
        callback(initial ? "INITIAL_SESSION" : session ? "SIGNED_IN" : "SIGNED_OUT", session);
      }
    } catch (error) {
      console.warn("[AleppoCenterCash] Neon session check failed", error);
    }
  };
  void checkSession(true);
  const timer = setInterval(() => void checkSession(), 3000);
  return {
    data: {
      subscription: {
        unsubscribe: () => {
          active = false;
          clearInterval(timer);
        },
      },
    },
  };
}
