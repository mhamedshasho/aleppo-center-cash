import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import AuraDashboard from "@/components/aura/AuraDashboard";
import { getSupabaseSession, signOutSupabase } from "@/lib/supabase";

export default function AuraDashboardRoute() {
  const [, navigate] = useLocation();
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    void getSupabaseSession()
      .then((session) => {
        if (!active) return;
        if (session) setAuthorized(true);
        else navigate("/", { replace: true });
      })
      .catch(() => {
        if (active) navigate("/", { replace: true });
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  if (checking || !authorized) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#e6e3f7] text-[#1c1650]">
        <p className="text-sm font-semibold">Checking your Supabase session…</p>
      </main>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden">
      <AuraDashboard
        defaultPage="dashboard"
        showSplash
        onLogout={() => {
          void signOutSupabase().catch(() => undefined).finally(() => navigate("/", { replace: true }));
        }}
      />
    </div>
  );
}
