import React, { createContext, useContext, useEffect, useLayoutEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Theme = "light" | "dark" | "gold" | "red" | "yellow-black";

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme, from?: HTMLElement) => void;
  toggleTheme?: (from?: HTMLElement) => void;
  switchable: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
  switchable?: boolean;
  workspaceId?: string | null;
}

const isTheme = (value: unknown): value is Theme =>
  value === "light" || value === "dark" || value === "gold" || value === "red" || value === "yellow-black";

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { ready: Promise<void> };
};

function applyThemeToDocument(nextTheme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = nextTheme;
  root.style.colorScheme = nextTheme === "dark" || nextTheme === "red" || nextTheme === "yellow-black" ? "dark" : "light";
  root.classList.remove("dark", "gold", "red", "yellow-black");
  if (nextTheme !== "light") root.classList.add(nextTheme);
  // Dark-surface themes must also activate the shared dark UI variant.
  // Without this, html:not(.dark) Aura rules keep painting light cards over them.
  if (nextTheme === "dark" || nextTheme === "red" || nextTheme === "yellow-black") root.classList.add("dark");
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function ThemeProvider({ children, defaultTheme = "light", switchable = false, workspaceId: explicitWorkspaceId }: ThemeProviderProps) {
  const [sharedWorkspaceId, setSharedWorkspaceId] = useState<string | null>(() => explicitWorkspaceId ?? (typeof localStorage !== "undefined" ? localStorage.getItem("aleppo-shared-workspace-id") : null));
  const workspaceId = explicitWorkspaceId ?? sharedWorkspaceId;
  useEffect(() => {
    if (explicitWorkspaceId) return;
    const syncWorkspace = () => setSharedWorkspaceId(localStorage.getItem("aleppo-shared-workspace-id"));
    window.addEventListener("aleppo-workspace-context", syncWorkspace);
    // Read again after the auth gate mounts; this also handles either effect order.
    syncWorkspace();
    return () => window.removeEventListener("aleppo-workspace-context", syncWorkspace);
  }, [explicitWorkspaceId]);
  const [theme, setThemeState] = useState<Theme>(() => {
    if (switchable && typeof localStorage !== "undefined") {
      const stored = localStorage.getItem("theme");
      return isTheme(stored) ? stored : defaultTheme;
    }
    return defaultTheme;
  });

  useEffect(() => {
    const client = supabase;
    if (!switchable || !workspaceId || !client) return;
    let active = true;

    const load = async () => {
      const { data, error } = await client.from("workspace_settings").select("theme").eq("workspace_id", workspaceId).maybeSingle();
      if (error) {
        console.warn("[AleppoCenterCash] shared theme load failed", error);
        return;
      }
      if (active && isTheme(data?.theme)) {
        setThemeState(data.theme);
        if (typeof localStorage !== "undefined") localStorage.setItem("theme", data.theme);
      }
      if (!data) {
        const { error: insertError } = await client.from("workspace_settings").insert({ workspace_id: workspaceId, theme });
        if (insertError && insertError.code !== "23505") console.warn("[AleppoCenterCash] shared theme initialize failed", insertError);
      }
    };

    void load();
    const channel = client.channel("workspace-theme-" + workspaceId)
      .on("postgres_changes", { event: "*", schema: "public", table: "workspace_settings", filter: "workspace_id=eq." + workspaceId }, (payload) => {
        const next = (payload.new as { theme?: unknown } | null)?.theme;
        if (active && isTheme(next)) {
          setThemeState(next);
          if (typeof localStorage !== "undefined") localStorage.setItem("theme", next);
        }
      })
      .subscribe();

    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, [workspaceId, switchable]);

  const setTheme = (nextTheme: Theme, from?: HTMLElement) => {
    const commit = () => {
      setThemeState(nextTheme);
      applyThemeToDocument(nextTheme);
    };

    const transitionDocument = document as ViewTransitionDocument;
    const startViewTransition = transitionDocument.startViewTransition;
    if (!startViewTransition || prefersReducedMotion()) {
      commit();
    } else {
      const rect = from?.getBoundingClientRect();
      const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 40;
      const y = rect ? rect.top + rect.height / 2 : 40;
      const radius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );
      const transition = startViewTransition.call(document, commit);
      void transition.ready
        .then(() => document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 450,
            easing: "ease-out",
            pseudoElement: "::view-transition-new(root)",
          },
        ))
        .catch(() => {
          // The theme has already been applied; animation failure must not block it.
        });
    }

    if (switchable && typeof localStorage !== "undefined") localStorage.setItem("theme", nextTheme);
    const client = supabase;
    if (switchable && workspaceId && client) {
      void client.from("workspace_settings").upsert({ workspace_id: workspaceId, theme: nextTheme }, { onConflict: "workspace_id" })
        .then(({ error }) => { if (error) console.warn("[AleppoCenterCash] shared theme save failed", error); });
    }
  };

  useLayoutEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const toggleTheme = switchable
    ? (from?: HTMLElement) => setTheme(theme === "light" ? "dark" : theme === "dark" ? "gold" : theme === "gold" ? "red" : theme === "red" ? "yellow-black" : "light", from)
    : undefined;

  return <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, switchable }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}
