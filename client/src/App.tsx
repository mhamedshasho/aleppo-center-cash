import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Router as WouterRouter, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import CloudAuthGate from "./components/CloudAuthGate";
import Home from "./pages/Home";
import Credits from "./pages/Credits";
import AdminRoute from "./components/AdminRoute";
import LandingPage from "./pages/LandingPage";
import "./ui-enhancements.css";
import "./web-redesign.css";
import "./manual-upgrade.css";
import "./password-toggle.css";
import "./theme-system.css";
import { checkForAppUpdateNotification, initializeNativeNotifications, scheduleUsageReminders } from "./lib/nativeNotifications";
import { initializeOneSignal } from "./lib/oneSignal";
type NavigationOptions = { replace?: boolean };
function useAppLocation(): [string, (to: string, options?: NavigationOptions) => void] {
  const isDesktopFile = window.location.protocol === "file:";
  const basePath = import.meta.env.BASE_URL.replace(/\/+$/, "");
  const readLocation = () => {
    if (isDesktopFile) {
      const hash = window.location.hash.replace(/^#/, "");
      return hash ? decodeURIComponent(hash) : "/";
    }
    const requestedRoute = new URLSearchParams(window.location.search).get("route");
    if (requestedRoute === "landing") return "/landing";
    const pathname = window.location.pathname || "/";
    if (basePath && basePath !== "." && pathname.startsWith(basePath)) {
      const remainder = pathname.slice(basePath.length);
      return remainder ? (remainder.startsWith("/") ? remainder : "/" + remainder) : "/";
    }
    return pathname;
  };
  const [location, setLocationState] = useState(readLocation);
  useEffect(() => {
    const sync = () => setLocationState(readLocation());
    const event = isDesktopFile ? "hashchange" : "popstate";
    window.addEventListener(event, sync);
    return () => window.removeEventListener(event, sync);
  }, [isDesktopFile]);
  const navigate = (to: string, options?: NavigationOptions) => {
    if (isDesktopFile) {
      const next = to.startsWith("/") ? to : "/" + to;
      if (options?.replace) window.location.replace("#" + next);
      else window.location.hash = next;
      return;
    }
    const normalized = to.startsWith("/") ? to : "/" + to;
    const target = basePath && basePath !== "."
      ? basePath + (normalized === "/" ? "/" : normalized)
      : normalized;
    if (options?.replace) window.history.replaceState({}, "", target);
    else window.history.pushState({}, "", target);
    setLocationState(normalized);
  };
  return [location, navigate];
}
function Router() {
  return (<WouterRouter hook={useAppLocation}><Switch>
    <Route path={"/landing"} component={LandingPage} />
    <Route path={"/admin"} component={AdminRoute} />
    <Route path={"/"} component={CloudAuthGate} />
    <Route path={"/credits"} component={Credits} />
    <Route path={"/:workspaceSlug"} component={CloudAuthGate} />
    <Route path={"/404"} component={NotFound} />
    <Route component={NotFound} />
  </Switch></WouterRouter>);
}
function App() {
  useEffect(() => {
    let active = true;
    let localNotificationsReady = false;

    const refreshReminders = () => {
      if (!active || !localNotificationsReady || document.visibilityState !== "visible") return;
      void scheduleUsageReminders().catch((error) => {
        console.warn("[AleppoCenterCash] reminder refresh failed", error);
      });
    };

    document.addEventListener("visibilitychange", refreshReminders);

    const initializeNotifications = async () => {
      // These SDKs request the same Android 13+ notification permission.
      // Run them sequentially so their permission dialogs cannot race.
      let oneSignalReady = false;
      try {
        oneSignalReady = await initializeOneSignal();
      } catch (error) {
        console.warn("[AleppoCenterCash] OneSignal initialization failed", error);
      }

      if (!active) return;

      try {
        // OneSignal asks for Android's shared notification permission first.
        // Ask through the local plugin only if OneSignal could not initialize.
        const ready = await initializeNativeNotifications({ requestPermission: !oneSignalReady });
        if (!ready || !active) return;
        localNotificationsReady = true;

        try {
          await scheduleUsageReminders();
        } catch (error) {
          console.warn("[AleppoCenterCash] usage reminders could not be scheduled", error);
        }

        void checkForAppUpdateNotification().catch((error) => {
          console.warn("[AleppoCenterCash] update notification check failed", error);
        });
      } catch (error) {
        console.warn("[AleppoCenterCash] native notification setup failed", error);
      }
    };

    void initializeNotifications();
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", refreshReminders);
    };
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    const updateDeviceClass = () => { const isPhone = window.innerWidth <= 820; root.classList.toggle("device-phone", isPhone); root.classList.toggle("device-pc", !isPhone); };
    updateDeviceClass(); window.addEventListener("resize", updateDeviceClass, { passive: true });
    return () => window.removeEventListener("resize", updateDeviceClass);
  }, []);
  return (<ErrorBoundary><ThemeProvider defaultTheme="light" switchable><TooltipProvider>
    <Toaster position="top-right" duration={3200} visibleToasts={3} closeButton expand={false} richColors={false} />
    <Router />
  </TooltipProvider></ThemeProvider></ErrorBoundary>);
}
export default App;