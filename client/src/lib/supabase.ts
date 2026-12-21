import { createClient } from "@neon/neon-js/supabase";

// The endpoint is public (it contains no database password or secret), so standalone Android/Desktop builds
// keep working even when their CI pipeline does not inject Vite environment variables.
const neonUrl =
  (import.meta.env.VITE_NEON_URL as string | undefined)?.trim() ||
  "https://ep-patient-butterfly-bgfm8hsc.c-9.eu-central-1.aws.neon.tech/neondb";

export const isNeonConfigured = Boolean(neonUrl);

type RealtimeFilter = {
  event: "*" | "INSERT" | "UPDATE" | "DELETE";
  schema: string;
  table: string;
  filter?: string;
};

type ChangePayload = {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  schema: string;
  table: string;
  new: Record<string, unknown>;
  old: Record<string, unknown>;
};

type ChangeHandler = (payload: ChangePayload) => void;

type PollingChannel = {
  on: (event: "postgres_changes", filter: RealtimeFilter, callback: ChangeHandler) => PollingChannel;
  subscribe: () => PollingChannel;
  unsubscribe: () => Promise<"ok">;
};

const baseClient = neonUrl ? createClient(neonUrl) : null;
const pollingChannels = new Set<PollingChannel>();

function createPollingChannel(_name: string): PollingChannel {
  const handlers: Array<{
    filter: RealtimeFilter;
    callback: ChangeHandler;
    previous: Map<string, string> | null;
    keyColumn: "id" | "workspace_id";
  }> = [];
  let timer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;

  const poll = async () => {
    if (!baseClient || stopped) return;

    await Promise.all(handlers.map(async (handler) => {
      if (handler.filter.schema !== "public") return;

      try {
        const expression = handler.filter.filter ?? "";
        const separator = expression.indexOf("=eq.");
        const column = separator >= 0 ? expression.slice(0, separator) : "";
        const value = separator >= 0 ? expression.slice(separator + 4) : "";

        let query = baseClient.from(handler.filter.table).select("*");
        if (column && value) query = query.eq(column, value);

        const { data, error } = await query;
        if (error) throw error;

        const next = new Map<string, { serialized: string; row: Record<string, unknown> }>();
        for (const rawRow of (data ?? []) as Record<string, unknown>[]) {
          const primaryKey = rawRow.id !== undefined ? "id" : "workspace_id";
          const id = String(rawRow[primaryKey] ?? "");
          if (!id) continue;
          handler.keyColumn = primaryKey;
          next.set(id, { serialized: JSON.stringify(rawRow), row: rawRow });
        }

        if (handler.previous === null) {
          handler.previous = new Map(Array.from(next, ([id, value]) => [id, value.serialized]));
          return;
        }

        const previous = handler.previous;
        for (const [id, value] of Array.from(next.entries())) {
          const oldValue = previous.get(id);
          if (oldValue === undefined) {
            if (handler.filter.event === "*" || handler.filter.event === "INSERT") {
              handler.callback({ eventType: "INSERT", schema: "public", table: handler.filter.table, new: value.row, old: {} });
            }
          } else if (oldValue !== value.serialized) {
            if (handler.filter.event === "*" || handler.filter.event === "UPDATE") {
              handler.callback({ eventType: "UPDATE", schema: "public", table: handler.filter.table, new: value.row, old: {} });
            }
          }
        }

        for (const id of Array.from(previous.keys())) {
          if (!next.has(id) && (handler.filter.event === "*" || handler.filter.event === "DELETE")) {
            handler.callback({ eventType: "DELETE", schema: "public", table: handler.filter.table, new: {}, old: { [handler.keyColumn]: id } });
          }
        }

        handler.previous = new Map(Array.from(next, ([id, value]) => [id, value.serialized]));
      } catch (error) {
        console.warn("[AleppoCenterCash] Neon polling update failed", error);
      }
    }));
  };

  const channel: PollingChannel = {
    on(event, filter, callback) {
      if (event === "postgres_changes") handlers.push({ filter, callback, previous: null, keyColumn: "id" });
      return channel;
    },
    subscribe() {
      if (!timer && !stopped) {
        void poll();
        timer = setInterval(() => void poll(), 4000);
      }
      pollingChannels.add(channel);
      return channel;
    },
    async unsubscribe() {
      stopped = true;
      if (timer) clearInterval(timer);
      timer = null;
      pollingChannels.delete(channel);
      return "ok";
    },
  };

  return channel;
}

export const supabase = baseClient
  ? Object.assign(baseClient, {
      channel: createPollingChannel,
      async removeChannel(channel: PollingChannel) {
        return channel.unsubscribe();
      },
    })
  : null;

export async function getSupabaseSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function signInWithPassword(email: string, password: string) {
  if (!supabase) throw new Error("Neon غير مهيأ بعد");
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signUpWithPassword(email: string, password: string) {
  if (!supabase) throw new Error("Neon غير مهيأ بعد");
  return supabase.auth.signUp({ email, password });
}

export async function signOutSupabase() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
