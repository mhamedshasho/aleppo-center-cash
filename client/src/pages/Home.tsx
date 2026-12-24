import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ChangeEvent, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  GitBranch,
  Bell,
  Building2,
  Check,
  CheckSquare,
  ChevronDown,
  Copy,
  LogOut,
  CircleDollarSign,
  Download,
  FileText,
  Image as ImageIcon,
  Heart,
  Home as HomeIcon,
  Landmark,
  LockKeyhole,
  Menu,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  WalletCards,
  Wifi,
  WifiOff,
  X,
  Moon,
  Sun,
  Settings,
  Upload,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { clearAllLocalData, readSyncQueue, removeSyncQueueItem } from "@/lib/localStore";
import { jsPDF } from "jspdf";
import { authenticateKey, hasAuthSession } from "@/lib/auth";
import WorkspaceAccessSettings from "@/components/WorkspaceAccessSettings";
import { validatePaymentDraft } from "@/lib/validation";
import { neonClient, signOutNeon, refreshNeonSession } from "@/lib/neonClient";
import { deleteAccountFromCloud, deletePaymentFromCloud, deleteWorkspaceFromCloud, pullCloudAccounts, pushLocalAccounts, resetWorkspaceData, subscribeToWorkspace, verifyWorkspaceAccess, SyncConflictError, WorkspaceUnavailableError } from "@/lib/neonClientSync";
import { createCloudBackup, createEncryptedRestorationFile, restoreCloudBackup, restoreEncryptedRestorationFile, setCloudRestorePassword } from "@/lib/backup";
import ActivityView from "@/pages/Activity";
import DollarBanknotes from "@/pages/DollarBanknotes";
import InvoiceMaker from "@/pages/InvoiceMaker";
import { useTheme } from "@/contexts/ThemeContext";
import type { Theme } from "@/contexts/ThemeContext";
import Manual from "@/pages/Manual";
import Updates from "@/pages/Updates";
import DesktopSidebar from "@/components/DesktopSidebar";
import WorkspaceManager, { type WorkspaceOption } from "@/components/WorkspaceManager";
import { showNativeNotification } from "@/lib/nativeNotifications";
import { identifyOneSignalUser } from "@/lib/oneSignal";
import { sendRemoteNotification } from "@/lib/remoteNotifications";

type ReportPalette = { accent: string; accentSoft: string; background: string; surface: string; surfaceAlt: string; text: string; muted: string; border: string; positive: string; negative: string };
const getReportPalette = (theme: Theme): ReportPalette => ({
  light: { accent: "#173f47", accentSoft: "#e8efeb", background: "#ffffff", surface: "#ffffff", surfaceAlt: "#f5f8f6", text: "#18353a", muted: "#718883", border: "#dfe9e4", positive: "#2f896d", negative: "#b35f50" },
  dark: { accent: "#4fba96", accentSoft: "#17352f", background: "#0d1719", surface: "#142225", surfaceAlt: "#192a2d", text: "#e5f0ed", muted: "#8fa6a2", border: "#293d40", positive: "#7ac9a4", negative: "#e18a80" },
  gold: { accent: "#8b6716", accentSoft: "#f4e7bc", background: "#fffdf7", surface: "#fffdf7", surfaceAlt: "#fbf8ef", text: "#3f321b", muted: "#8b7b57", border: "#e6d7ad", positive: "#547b42", negative: "#a95f4d" },
  red: { accent: "#e33445", accentSoft: "#3a2027", background: "#111113", surface: "#1b1a1d", surfaceAlt: "#242125", text: "#f4eeee", muted: "#b4a9ad", border: "#3b3035", positive: "#83c6a2", negative: "#ff8994" },
  "yellow-black": { accent: "#f2c300", accentSoft: "#2a2408", background: "#080808", surface: "#151515", surfaceAlt: "#202020", text: "#f5f5f5", muted: "#a6a6a6", border: "#303030", positive: "#f2c300", negative: "#ff7b7b" },
})[theme];

type Currency = "SYP" | "USD";
type InvoiceTheme = "light" | "dark" | "gold" | "red" | "yellow-black";
const isInvoiceTheme = (value: unknown): value is InvoiceTheme => value === "light" || value === "dark" || value === "gold" || value === "red" || value === "yellow-black";
type PaymentType = "credit" | "debit";
type View = "dashboard" | "accounts" | "account" | "activity" | "invoice" | "manual" | "updates" | "settings" | "banknotes";

type Payment = {
  id: number;
  remoteId?: string;
  version?: number;
  name: string;
  amount: number;
  currency: Currency;
  type: PaymentType;
  date: string;
};

type Account = {
  id: number;
  remoteId?: string;
  version?: number;
  name: string;
  owner: string;
  accent: string;
  payments: Payment[];
};

type NotificationItem = {
  id: string;
  remoteId?: number;
  action: string;
  entity: string;
  title: string;
  detail: string;
  createdAt: string;
  read: boolean;
};

const notificationActionLabels: Record<string, string> = {
  create: "إضافة",
  update: "تعديل",
  delete: "حذف",
  import: "استيراد",
  export: "تصدير",
  login: "تسجيل دخول",
  sync: "مزامنة",
  conflict: "تعارض",
};

const notificationEntityLabels: Record<string, string> = {
  account: "حساب",
  payment: "دفعة",
  backup: "نسخة احتياطية",
  workspace: "مساحة العمل",
  member: "عضو",
  session: "جلسة",
};

const parseNotificationSummary = (summary: string) => {
  try {
    return JSON.parse(summary) as Record<string, unknown>;
  } catch {
    return {};
  }
};

type AuditNotificationRow = {
  id: number;
  action: string;
  entity: string;
  summary: string;
  created_at: string;
  user_id?: string | null;
  entity_id?: string | null;
};

const notificationTargetName = (entry: Pick<AuditNotificationRow, "action" | "entity" | "summary">) => {
  const data = parseNotificationSummary(entry.summary);
  const after = data.after && typeof data.after === "object" ? data.after as Record<string, unknown> : null;
  return String(data.name ?? after?.name ?? data.label ?? (entry.entity === "backup" ? "نسخة احتياطية" : notificationEntityLabels[entry.entity] ?? entry.entity));
};

const makeNotification = (entry: AuditNotificationRow, read: boolean): NotificationItem => {
  const detail = notificationTargetName(entry);
  return {
    id: "remote-" + entry.id,
    remoteId: entry.id,
    action: entry.action,
    entity: entry.entity,
    title: (notificationActionLabels[entry.action] ?? entry.action) + " " + (notificationEntityLabels[entry.entity] ?? entry.entity),
    detail,
    createdAt: entry.created_at,
    read,
  };
};

const notificationMatchesAuditRow = (
  notification: NotificationItem,
  entry: AuditNotificationRow,
  maxAgeMs = 15000,
) => {
  if (notification.remoteId === entry.id) return true;
  if (notification.remoteId) return false;
  if (
    notification.action !== entry.action ||
    notification.entity !== entry.entity ||
    notification.detail !== notificationTargetName(entry)
  ) return false;

  const age = Math.abs(new Date(notification.createdAt).getTime() - new Date(entry.created_at).getTime());
  return Number.isFinite(age) && age <= maxAgeMs;
};

const mergeLoadedNotifications = (current: NotificationItem[], entries: AuditNotificationRow[]) => {
  const loaded = entries.map((entry) => {
    const previous = current.find((notification) => notificationMatchesAuditRow(notification, entry));
    return makeNotification(entry, previous?.read ?? true);
  });
  const recentLocal = current.filter((notification) =>
    !notification.remoteId &&
    Date.now() - new Date(notification.createdAt).getTime() <= 60000 &&
    !loaded.some((remote) => notification.action === remote.action &&
      notification.entity === remote.entity &&
      notification.detail === remote.detail &&
      Math.abs(new Date(notification.createdAt).getTime() - new Date(remote.createdAt).getTime()) <= 15000),
  );

  return [...recentLocal, ...loaded]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 12);
};

// Before the database audit triggers were the single source of truth, the
// client also inserted a simple {"name": "..."} audit row for account/payment
// changes. Pair those legacy rows with their trigger-generated counterparts
// so old duplicate notifications do not keep appearing after the fix.
const isLegacyClientAuditRow = (entry: AuditNotificationRow) => {
  if (!["account", "payment"].includes(entry.entity) || !["create", "update", "delete"].includes(entry.action)) return false;
  const data = parseNotificationSummary(entry.summary);
  return Object.keys(data).length === 1 && typeof data.name === "string";
};

const dedupeLegacyAuditRows = (entries: AuditNotificationRow[]) => {
  const removed = new Set<number>();
  const matchedTriggerRows = new Set<number>();

  for (const legacy of entries.filter(isLegacyClientAuditRow)) {
    const legacyName = notificationTargetName(legacy);
    const legacyTime = new Date(legacy.created_at).getTime();
    const matches = entries
      .filter((candidate) => {
        if (candidate.id === legacy.id || isLegacyClientAuditRow(candidate) || matchedTriggerRows.has(candidate.id)) return false;
        if (candidate.action !== legacy.action || candidate.entity !== legacy.entity) return false;
        if (legacy.user_id && candidate.user_id && legacy.user_id !== candidate.user_id) return false;
        if (legacy.entity_id && candidate.entity_id && legacy.entity_id !== candidate.entity_id) return false;
        if (notificationTargetName(candidate) !== legacyName) return false;
        const difference = Math.abs(new Date(candidate.created_at).getTime() - legacyTime);
        return Number.isFinite(difference) && difference <= 60000;
      })
      .sort((a, b) =>
        Math.abs(new Date(a.created_at).getTime() - legacyTime) -
        Math.abs(new Date(b.created_at).getTime() - legacyTime),
      );

    if (matches[0]) {
      removed.add(legacy.id);
      matchedTriggerRows.add(matches[0].id);
    }
  }

  return entries
    .filter((entry) => !removed.has(entry.id))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
};

const initialAccounts: Account[] = [];

const navItems: { id: View; label: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "نظرة عامة", icon: HomeIcon },
  { id: "accounts", label: "الحسابات", icon: WalletCards },
  { id: "banknotes", label: "الأوراق النقدية", icon: CircleDollarSign },
  { id: "activity", label: "التعديلات", icon: Activity },
  { id: "invoice", label: "صانع الفواتير", icon: FileText },
  { id: "manual", label: "دليل الاستخدام", icon: BookOpen },
  { id: "updates", label: "التحديثات", icon: GitBranch },
  { id: "settings", label: "الإعدادات", icon: Settings },
];

const formatAmount = (amount: number, currency: Currency) => {
  const formatted = new Intl.NumberFormat(currency === "SYP" ? "ar-SY" : "en-US", {
    maximumFractionDigits: currency === "SYP" ? 0 : 2,
  }).format(amount);
  return currency === "SYP" ? `${formatted} ل.س` : `$${formatted}`;
};

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("ar-SY", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${date}T12:00:00`));

const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character] ?? character);

const isTransientSyncError = (error: unknown) => {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  if (typeof error !== "object" || error === null) return false;
  const status = "status" in error ? Number((error as { status?: unknown }).status) : 0;
  const message = error instanceof Error ? error.message : String(error);
  return [408, 425, 429, 500, 502, 503, 504].includes(status) || /failed to fetch|network|timeout|timed out|connection|abort/i.test(message);
};



function calculateTotals(accounts: Account[]) {
  return (Object.keys({ SYP: true, USD: true }) as Currency[]).reduce(
    (result, currency) => {
      const payments = accounts.flatMap((account) => account.payments).filter((payment) => payment.currency === currency);
      result[currency] = {
        credit: payments.filter((payment) => payment.type === "credit").reduce((sum, payment) => sum + payment.amount, 0),
        debit: payments.filter((payment) => payment.type === "debit").reduce((sum, payment) => sum + payment.amount, 0),
      };
      return result;
    },
    {} as Record<Currency, { credit: number; debit: number }>,
  );
}

export default function Home({ cloudUser, cloudWorkspace, availableWorkspaces = [], onSwitchWorkspace, onCreateWorkspace, onJoinWorkspace, onDeleteWorkspace }: { cloudUser?: { id: string; email?: string | null } | null; cloudWorkspace?: { id: string; name: string; role: "owner" | "member" } | null; availableWorkspaces?: WorkspaceOption[]; onSwitchWorkspace?: (workspace: WorkspaceOption) => Promise<void>; onCreateWorkspace?: (name: string) => Promise<void>; onJoinWorkspace?: (workspaceId: string) => Promise<void>; onDeleteWorkspace?: () => Promise<void> } = {}) {
  const { theme, setTheme, toggleTheme } = useTheme();
  const shouldReduceMotion = useReducedMotion();
  const [isUnlocked, setIsUnlocked] = useState(() => Boolean(cloudUser) || hasAuthSession());
  const [keyValue, setKeyValue] = useState("");
  const [accounts, setAccounts] = useState<Account[]>(() => cloudWorkspace ? [] : initialAccounts);
  const [storageReady, setStorageReady] = useState(false);
  const [sharedInvoiceLogo, setSharedInvoiceLogo] = useState("");
  const [logoCircleColor, setLogoCircleColor] = useState("#25606a");
  const [invoiceTheme, setInvoiceTheme] = useState<InvoiceTheme>("light");
  const [view, setView] = useState<View>("dashboard");
  const [dashboardCurrency, setDashboardCurrency] = useState<Currency>("SYP");
  const [selectedAccountId, setSelectedAccountId] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAccountId, setPaymentAccountId] = useState<number | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const [showWorkspaceManager, setShowWorkspaceManager] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const notificationWrapperRef = useRef<HTMLDivElement | null>(null);
  const [backupPassword, setBackupPassword] = useState("");
  const [backupBusy, setBackupBusy] = useState(false);
  const [mutationBusy, setMutationBusy] = useState(false);
  const mutationBusyRef = useRef(false);
  const restorationFileInputRef = useRef<HTMLInputElement | null>(null);
  const [newAccountName, setNewAccountName] = useState("");
  const [newAccountOwner, setNewAccountOwner] = useState("");
  const [editingAccountId, setEditingAccountId] = useState<number | null>(null);
  const [editingPaymentId, setEditingPaymentId] = useState<number | null>(null);
  const [paymentDraft, setPaymentDraft] = useState({ name: "", amount: "", currency: "SYP" as Currency, type: "credit" as PaymentType, date: new Date().toISOString().slice(0, 10) });
  const [syncState, setSyncState] = useState<"local" | "syncing" | "synced" | "offline" | "conflict">(cloudWorkspace ? "syncing" : "offline");
  const [, setLocation] = useLocation();
  const [syncReadyVersion, setSyncReadyVersion] = useState(0);
  const syncInFlight = useRef(false);
  const pendingSync = useRef<{ accounts: Account[]; deletedAccountIds: { id: string; version?: number }[]; deletedPaymentIds: { id: string; version?: number }[] } | null>(null);
  const syncReadyRef = useRef(!cloudWorkspace || !cloudUser);
  const initialCloudSyncRef = useRef<Promise<void>>(Promise.resolve());
  const latestSyncedFingerprint = useRef<string | null>(null);
  const syncGeneration = useRef(0);
  const refreshQueuedRef = useRef(false);
  const cloudRecoveryInFlightRef = useRef(false);
  const deletedAccountIds = useRef(new Map<string, number | undefined>());
  const deletedPaymentIds = useRef(new Map<string, number | undefined>());

  const selectedAccount = accounts.find((account) => account.id === selectedAccountId) ?? accounts[0];
  const totals = useMemo(() => calculateTotals(accounts), [accounts]);
  const filteredAccounts = accounts.filter((account) => `${account.name} ${account.owner}`.toLowerCase().includes(searchTerm.toLowerCase()));
  const unreadNotificationCount = notifications.filter((notification) => !notification.read).length;

  useEffect(() => {
    const client = neonClient;
    if (!cloudWorkspace?.id || !client) return;
    localStorage.setItem("aleppo-shared-workspace-id", cloudWorkspace.id);
    window.dispatchEvent(new Event("aleppo-workspace-context"));
    let active = true;
    const loadBranding = async () => {
      const { data, error } = await client.from("workspace_settings").select("invoice_logo_data,brand_circle_color,invoice_theme").eq("workspace_id", cloudWorkspace.id).maybeSingle();
      if (!error && active) {
        setSharedInvoiceLogo(typeof data?.invoice_logo_data === "string" ? data.invoice_logo_data : "");
        setLogoCircleColor(typeof data?.brand_circle_color === "string" && /^#[0-9a-fA-F]{6}$/.test(data.brand_circle_color) ? data.brand_circle_color : "#25606a");
        setInvoiceTheme(isInvoiceTheme(data?.invoice_theme) ? data.invoice_theme : "light");
      }
    };
    void loadBranding();
    const channel = client.channel("workspace-branding-" + cloudWorkspace.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "workspace_settings", filter: "workspace_id=eq." + cloudWorkspace.id }, (payload) => {
        const nextRow = payload.new as { invoice_logo_data?: unknown; brand_circle_color?: unknown; invoice_theme?: unknown } | null;
        if (active) {
          setSharedInvoiceLogo(typeof nextRow?.invoice_logo_data === "string" ? nextRow.invoice_logo_data : "");
          setLogoCircleColor(typeof nextRow?.brand_circle_color === "string" && /^#[0-9a-fA-F]{6}$/.test(nextRow.brand_circle_color) ? nextRow.brand_circle_color : "#25606a");
          if (isInvoiceTheme(nextRow?.invoice_theme)) setInvoiceTheme(nextRow.invoice_theme);
        }
      }).subscribe();
    return () => { active = false; void client.removeChannel(channel); };
  }, [cloudWorkspace?.id]);

  const saveSharedInvoiceLogo = async (logo: string) => {
    const client = neonClient;
    if (!cloudWorkspace?.id) return;
    if (!client) throw new Error("Neon غير مهيأ بعد");
    const { error } = await client.from("workspace_settings").upsert({ workspace_id: cloudWorkspace.id, invoice_logo_data: logo }, { onConflict: "workspace_id" });
    if (error) { toast.error("تعذر حفظ شعار الفواتير على الخادم"); throw error; }
    setSharedInvoiceLogo(logo);
  };

  const saveLogoCircleColor = async (color: string) => {
    const client = neonClient;
    if (!cloudWorkspace?.id) throw new Error("لا توجد مساحة عمل متصلة");
    if (!client) throw new Error("Neon غير مهيأ بعد");
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw new Error("لون غير صالح");
    const previousColor = logoCircleColor;
    setLogoCircleColor(color);
    const { error } = await client.from("workspace_settings").upsert({ workspace_id: cloudWorkspace.id, brand_circle_color: color }, { onConflict: "workspace_id" });
    if (error) {
      setLogoCircleColor(previousColor);
      console.error("[AleppoCenterCash] logo circle color save failed", error);
      toast.error("تعذر حفظ لون خلفية شعار الفاتورة في Neon");
      throw error;
    }
    toast.success("تم حفظ لون خلفية شعار الفاتورة في Neon");
  };

  const saveInvoiceTheme = async (nextTheme: InvoiceTheme) => {
    const client = neonClient;
    if (!cloudWorkspace?.id) throw new Error("لا توجد مساحة عمل متصلة");
    if (!client) throw new Error("Neon غير مهيأ بعد");
    if (!isInvoiceTheme(nextTheme)) throw new Error("تصميم فاتورة غير صالح");
    const previousTheme = invoiceTheme;
    setInvoiceTheme(nextTheme);
    const { error } = await client.from("workspace_settings").upsert({ workspace_id: cloudWorkspace.id, invoice_theme: nextTheme }, { onConflict: "workspace_id" });
    if (error) {
      setInvoiceTheme(previousTheme);
      console.error("[AleppoCenterCash] invoice theme save failed", error);
      toast.error("تعذر حفظ تصميم الفاتورة في Neon");
      throw error;
    }
    toast.success("تم حفظ تصميم الفاتورة");
  };

  useEffect(() => {
    if (!cloudUser?.id) return;
    void identifyOneSignalUser(cloudUser.id).catch(() => undefined);
  }, [cloudUser?.id]);

  const pushClientNotification = (action: string, entity: string, detail: string) => {
    const item: NotificationItem = {
      id: "local-" + Date.now() + "-" + Math.random().toString(36).slice(2),
      action,
      entity,
      title: (notificationActionLabels[action] ?? action) + " " + (notificationEntityLabels[entity] ?? entity),
      detail,
      createdAt: new Date().toISOString(),
      read: false,
    };
    setNotifications((current) => [item, ...current].slice(0, 12));
  };

  const markNotificationsRead = () => {
    setNotifications((current) => current.map((notification) => ({ ...notification, read: true })));
  };

  useEffect(() => {
    if (!showNotifications) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      const wrapper = notificationWrapperRef.current;
      if (wrapper && !wrapper.contains(event.target as Node)) setShowNotifications(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowNotifications(false);
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [showNotifications]);

  useEffect(() => {
    let active = true;
    void clearAllLocalData().catch(() => undefined).finally(() => {
      if (active) setStorageReady(true);
    });
    return () => { active = false; };
  }, []);

  const mergeServerMetadata = (candidate: Account[], pushed: Account[]) => {
    const pushedByAccountId = new Map(pushed.map((account) => [account.id, account]));
    return candidate.map((account) => {
      const serverAccount = pushedByAccountId.get(account.id);
      if (!serverAccount) return account;
      const pushedByPaymentId = new Map(serverAccount.payments.map((payment) => [payment.id, payment]));
      return {
        ...account,
        remoteId: serverAccount.remoteId,
        version: serverAccount.version,
        payments: account.payments.map((payment) => {
          const serverPayment = pushedByPaymentId.get(payment.id);
          return serverPayment ? { ...payment, remoteId: serverPayment.remoteId, version: serverPayment.version } : payment;
        }),
      };
    });
  };

  const flushSyncQueue = async (): Promise<boolean> => {
    if (!cloudWorkspace || !cloudUser || !syncReadyRef.current || syncInFlight.current) return true;

    const queue = await readSyncQueue();
    const matching = queue
      .filter((item) => item.workspaceId === cloudWorkspace.id && item.userId === cloudUser.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const latest = matching.at(-1);
    if (!latest) return true;

    const deletedAccountMap = new Map<string, number | undefined>();
    const deletedPaymentMap = new Map<string, number | undefined>();

    for (const item of matching) {
      for (const deletion of item.deletedAccountIds ?? []) deletedAccountMap.set(deletion.id, deletion.version);
      for (const deletion of item.deletedPaymentIds ?? []) deletedPaymentMap.set(deletion.id, deletion.version);
    }

    const deletedAccounts = Array.from(deletedAccountMap, ([id, version]) => ({ id, version }));
    const deletedPayments = Array.from(deletedPaymentMap, ([id, version]) => ({ id, version }));

    syncInFlight.current = true;
    try {
      const pushed = await pushLocalAccounts(
        latest.workspaceId,
        latest.userId,
        latest.accounts,
        deletedAccounts,
        deletedPayments,
      );

      if (latest.accounts.length > 0 && pushed.length === 0) {
        throw new Error("Queued sync returned an empty account list");
      }

      const syncedAccounts = mergeServerMetadata(latest.accounts, pushed);
      latestSyncedFingerprint.current = JSON.stringify(syncedAccounts);
      setAccounts(syncedAccounts);

      for (const item of matching) await removeSyncQueueItem(item.id);
      for (const deletion of deletedAccounts) deletedAccountIds.current.delete(deletion.id);
      for (const deletion of deletedPayments) deletedPaymentIds.current.delete(deletion.id);
      setSyncState("synced");
      console.info("[AleppoCenterCash] queued sync flushed", { accounts: syncedAccounts.length });
      return true;
    } catch (error) {
      console.error("[AleppoCenterCash] queued sync failed", error);
      setSyncState(error instanceof SyncConflictError ? "conflict" : "offline");
      return false;
    } finally {
      syncInFlight.current = false;
    }
  };

  const syncAccounts = async (
    candidate: Account[],
    deletionOverrides?: {
      deletedAccountIds?: { id: string; version?: number }[];
      deletedPaymentIds?: { id: string; version?: number }[];
    },
  ) => {
    if (!cloudWorkspace || !cloudUser) return;

    await verifyWorkspaceAccess(cloudWorkspace.id, cloudUser.id);

    const deletedAccounts = deletionOverrides?.deletedAccountIds ?? Array.from(deletedAccountIds.current, ([id, version]) => ({ id, version }));
    const deletedPayments = deletionOverrides?.deletedPaymentIds ?? Array.from(deletedPaymentIds.current, ([id, version]) => ({ id, version }));

    if (syncInFlight.current) throw new Error("sync_busy");

    pendingSync.current = {
      accounts: candidate,
      deletedAccountIds: deletedAccounts,
      deletedPaymentIds: deletedPayments,
    };

    syncInFlight.current = true;

    try {
      while (pendingSync.current) {
        const work = pendingSync.current;
        pendingSync.current = null;
        const generation = ++syncGeneration.current;
        setSyncState("syncing");

        try {
          const pushed = await pushLocalAccounts(
            cloudWorkspace.id,
            cloudUser.id,
            work.accounts,
            work.deletedAccountIds,
            work.deletedPaymentIds,
          );

          console.info("[AleppoCenterCash] pushed result:", pushed);
          console.info("[AleppoCenterCash] setAccounts called with:", pushed.length, "accounts");
          console.info("[AleppoCenterCash] sync push", {
            candidateAccounts: work.accounts.length,
            pushedAccounts: pushed.length,
            deletedAccounts: work.deletedAccountIds.length,
            deletedPayments: work.deletedPaymentIds.length,
          });

          if (work.accounts.length > 0 && pushed.length === 0) {
            throw new Error("pushLocalAccounts returned empty for a non-empty candidate");
          }

          if (generation !== syncGeneration.current) continue;

          const latestPending = (pendingSync as {
            current: {
              accounts: Account[];
              deletedAccountIds: { id: string; version?: number }[];
              deletedPaymentIds: { id: string; version?: number }[];
            } | null;
          }).current;
          if (latestPending !== null) {
            pendingSync.current = {
              accounts: mergeServerMetadata(latestPending.accounts, pushed),
              deletedAccountIds: latestPending.deletedAccountIds,
              deletedPaymentIds: latestPending.deletedPaymentIds,
            };
            continue;
          }

          const syncedAccounts = mergeServerMetadata(work.accounts, pushed);
          latestSyncedFingerprint.current = JSON.stringify(syncedAccounts);

          if (generation !== syncGeneration.current) continue;

          setAccounts(syncedAccounts);
          const queuedItems = await readSyncQueue();
          for (const item of queuedItems) {
            if (item.workspaceId === cloudWorkspace.id && item.userId === cloudUser.id) {
              await removeSyncQueueItem(item.id);
            }
          }
          for (const deletion of work.deletedAccountIds) deletedAccountIds.current.delete(deletion.id);
          for (const deletion of work.deletedPaymentIds) deletedPaymentIds.current.delete(deletion.id);
          setSyncState("synced");
          refreshQueuedRef.current = false;
        } catch (error) {
          if (generation !== syncGeneration.current) continue;

          console.error("[AleppoCenterCash] syncAccounts error", error);
          setSyncState(error instanceof SyncConflictError ? "conflict" : "offline");
          const errorCode = typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code ?? "")
        : "";
      const errorMessage = error instanceof Error ? error.message : "";
      toast.error(
            error instanceof SyncConflictError
              ? "في تعديل جديد من الجهاز التاني — حدّث الصفحة للمراجعة"
              : errorCode === "23505"
                ? "السجل موجود مسبقاً — أعد المحاولة مرة ثانية"
                : errorMessage === "sync_busy"
                  ? "المزامنة ما زالت جارية — انتظر لحظة وجرب مرة ثانية"
                  : "تعذر الاتصال بـ Neon. لم يتم حفظ التعديل.",
          );
          throw error;
        }
      }
    } finally {
      syncInFlight.current = false;
    }
  };

  useEffect(() => {
    if (!storageReady || !cloudWorkspace || !cloudUser) {
      syncReadyRef.current = !cloudWorkspace || !cloudUser;
      initialCloudSyncRef.current = Promise.resolve();
      return;
    }

    syncReadyRef.current = false;
    const generation = ++syncGeneration.current;
    let active = true;

    const initialSync = (async () => {
      let connected = false;
      try {
        const remoteAccounts = await pullCloudAccounts(cloudWorkspace.id);
        if (!active || generation !== syncGeneration.current) return;

        latestSyncedFingerprint.current = JSON.stringify(remoteAccounts);
        setAccounts(remoteAccounts);
        setSyncState("synced");
        syncReadyRef.current = true;
        connected = true;
        setSyncReadyVersion((value) => value + 1);
      } catch (error) {
        if (!active || generation !== syncGeneration.current) return;
        console.error("[AleppoCenterCash] initial cloud pull failed", error);
        syncReadyRef.current = false;
        setSyncState("offline");
      } finally {
        if (active && generation === syncGeneration.current && !connected) {
          syncReadyRef.current = false;
          setSyncReadyVersion((value) => value + 1);
        }
      }
    })();

    initialCloudSyncRef.current = initialSync;

    return () => {
      active = false;
    };
  }, [storageReady, cloudWorkspace?.id, cloudUser?.id]);

  useEffect(() => {
    if (!cloudWorkspace || !cloudUser) return;

    let active = true;
    const verify = async () => {
      if (!active || document.visibilityState !== "visible") return;
      try {
        await verifyWorkspaceAccess(cloudWorkspace.id, cloudUser.id);
      } catch (error) {
        if (!active) return;
        if (error instanceof WorkspaceUnavailableError) {
          await clearAllLocalData().catch(() => undefined);
          const { neonClient } = await import("@/lib/neonClient");
          await signOutNeon().catch(() => undefined);
          toast.error("مساحة العمل لم تعد موجودة. رجعناك لصفحة الدخول.");
          window.location.replace("/");
        }
      }
    };

    const verifyWhenVisible = () => {
      if (document.visibilityState === "visible") void verify();
    };

    void verify();
    const verifyTimer = window.setInterval(() => void verify(), 60000);
    document.addEventListener("visibilitychange", verifyWhenVisible);
    window.addEventListener("focus", verifyWhenVisible);
    window.addEventListener("online", verifyWhenVisible);

    return () => {
      active = false;
      window.clearInterval(verifyTimer);
      document.removeEventListener("visibilitychange", verifyWhenVisible);
      window.removeEventListener("focus", verifyWhenVisible);
      window.removeEventListener("online", verifyWhenVisible);
    };
  }, [cloudWorkspace?.id, cloudUser?.id]);

  useEffect(() => {
    if (!cloudWorkspace?.id || !cloudUser?.id || !neonClient) {
      setNotifications([]);
      setShowNotifications(false);
      return;
    }

    let active = true;
    const client = neonClient;
    setNotifications([]);

    const loadNotifications = async () => {
      const { data, error } = await client
        .from("audit_log")
        .select("id,action,entity,summary,created_at,user_id,entity_id")
        .eq("workspace_id", cloudWorkspace.id)
        .order("created_at", { ascending: false })
        .limit(24);

      if (!error && active) {
        const uniqueEntries = dedupeLegacyAuditRows((data ?? []) as AuditNotificationRow[]).slice(0, 24);
        setNotifications((current) => mergeLoadedNotifications(current, uniqueEntries));
      }
    };

    void loadNotifications();

    const channel = neonClient
      .channel("notifications-" + cloudWorkspace.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "audit_log", filter: "workspace_id=eq." + cloudWorkspace.id }, (payload) => {
        const entry = payload.new as AuditNotificationRow;
        const incoming = makeNotification(entry, false);
        // Cross-device OS alerts are delivered by OneSignal. Do not also schedule
        // a local notification for this Realtime event or Android shows it twice.
        setNotifications((current) => {
          const duplicateIndex = current.findIndex((notification) =>
            notification.remoteId === incoming.remoteId ||
            (!notification.remoteId &&
              notification.action === incoming.action &&
              notification.entity === incoming.entity &&
              notification.detail === incoming.detail &&
              Date.now() - new Date(notification.createdAt).getTime() < 10000),
          );
          if (duplicateIndex >= 0) {
            const next = [...current];
            next[duplicateIndex] = { ...incoming, read: current[duplicateIndex].read };
            return next;
          }
          return [incoming, ...current].slice(0, 12);
        });
      })
      .subscribe();

    return () => {
      active = false;
      void neonClient?.removeChannel(channel);
    };
  }, [cloudWorkspace?.id, cloudUser?.id]);

  useEffect(() => {
    if (!cloudWorkspace || !cloudUser) return;

    const refresh = async () => {
      if (!syncReadyRef.current) return;
      if (syncInFlight.current || pendingSync.current) {
        refreshQueuedRef.current = true;
        return;
      }

      const queueFlushed = await flushSyncQueue();
      if (!queueFlushed || syncInFlight.current || pendingSync.current) return;

      const generation = ++syncGeneration.current;
      void pullCloudAccounts(cloudWorkspace.id).then((remoteAccounts) => {
        if (generation !== syncGeneration.current || syncInFlight.current || pendingSync.current) return;
        latestSyncedFingerprint.current = JSON.stringify(remoteAccounts);
        setAccounts(remoteAccounts);
        setSyncState("synced");
      }).catch((error) => {
        console.error("[AleppoCenterCash] realtime pull failed", error);
        setSyncState("offline");
      });
    };

    const unsubscribe = subscribeToWorkspace(cloudWorkspace.id, refresh);
    window.addEventListener("online", refresh);

    return () => {
      unsubscribe();
      window.removeEventListener("online", refresh);
    };
  }, [cloudWorkspace?.id, cloudUser?.id]);

  useEffect(() => {
    if (syncReadyVersion > 0) void flushSyncQueue();
  }, [syncReadyVersion, cloudWorkspace?.id, cloudUser?.id]);

  useEffect(() => {
    if (!cloudWorkspace || !cloudUser || syncState !== "offline") return;

    let active = true;
    const recoverCloudConnection = async () => {
      if (!active || document.visibilityState !== "visible" || cloudRecoveryInFlightRef.current || syncInFlight.current || pendingSync.current) return;
      cloudRecoveryInFlightRef.current = true;
      setSyncState("syncing");
      try {
        const queueFlushed = await flushSyncQueue();
        if (!active || !queueFlushed) {
          if (active) setSyncState("offline");
          return;
        }
        const remoteAccounts = await pullCloudAccounts(cloudWorkspace.id);
        if (!active) return;
        latestSyncedFingerprint.current = JSON.stringify(remoteAccounts);
        setAccounts(remoteAccounts);
        setSyncState("synced");
        console.info("[AleppoCenterCash] cloud connection recovered");
      } catch (error) {
        console.error("[AleppoCenterCash] cloud recovery failed", error);
        if (active) setSyncState("offline");
      } finally {
        cloudRecoveryInFlightRef.current = false;
      }
    };

    const recoverWhenAvailable = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void recoverCloudConnection();
    };

    void recoverCloudConnection();
    const timer = window.setInterval(() => void recoverCloudConnection(), 30000);
    document.addEventListener("visibilitychange", recoverWhenAvailable);
    window.addEventListener("online", recoverWhenAvailable);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", recoverWhenAvailable);
      window.removeEventListener("online", recoverWhenAvailable);
    };
  }, [syncState, cloudWorkspace?.id, cloudUser?.id]);

  const recordAudit = async (
    action: "create" | "update" | "delete" | "import" | "export",
    entity: "account" | "payment" | "backup",
    label: string,
    entityId?: string | null,
  ) => {
    pushClientNotification(action, entity, label);
    if (!neonClient || !cloudWorkspace || !cloudUser) return;

    // Account/payment rows are audited by Neon triggers. Inserting another
    // audit_log row here produced two reports for one mutation.
    if (entity === "account" || entity === "payment") {
      void sendRemoteNotification({
        workspaceId: cloudWorkspace.id,
        action,
        entity,
        title: (notificationActionLabels[action] ?? action) + " " + (notificationEntityLabels[entity] ?? entity),
        body: label,
      });
      return;
    }

    // Backup import/export does not have a database row trigger, so it remains
    // explicitly recorded by the client.
    const { error } = await neonClient.from("audit_log").insert({
      workspace_id: cloudWorkspace.id,
      user_id: cloudUser.id,
      actor_email: cloudUser.email ?? null,
      action,
      entity,
      entity_id: entityId ?? null,
      summary: JSON.stringify({ name: label }),
    });
    if (error) {
      console.error("[AleppoCenterCash] audit insert failed", error);
    }
  };

  const notifyNativeMutation = (action: "create" | "update" | "delete", entity: "account" | "payment", label: string) => {
    void showNativeNotification({
      title: (notificationActionLabels[action] ?? action) + " " + (notificationEntityLabels[entity] ?? entity),
      body: label,
      id: 500000 + Math.floor(Date.now() % 400000000),
    }).catch((error) => console.error("[AleppoCenterCash] native notification failed", error));
  };

  const openAccount = (id: number) => {
    setSelectedAccountId(id);
    setView("account");
    setShowMobileNav(false);
  };

  const openAccountEditor = (account: Account) => {
    setEditingAccountId(account.id);
    setNewAccountName(account.name);
    setNewAccountOwner(account.owner);
    setShowAccountModal(true);
  };

  const resetEverything = async () => {
    if (!cloudWorkspace || cloudWorkspace.role !== "owner") {
      toast.error("حذف مساحة العمل متاح لمالك المساحة فقط");
      return;
    }
    if (!window.confirm("متأكد؟ رح تنحذف مساحة العمل نهائياً مع كل الحسابات والدفعات، وما في تراجع.")) return;
    try {
      await deleteWorkspaceFromCloud(cloudWorkspace.id);
      await clearAllLocalData().catch(() => undefined);
      const { neonClient } = await import("@/lib/neonClient");
      await refreshNeonSession();
      toast.success("انحذفت مساحة العمل نهائياً");
      window.location.replace("/");
    } catch (error) {
      console.error("[AleppoCenterCash] workspace deletion failed", error);
      toast.error(error instanceof Error ? error.message : "ما قدرنا نحذف مساحة العمل");
    }
  };
  const deleteAccountData = async () => {
    if (!window.confirm("متأكد؟ رح ينحذف حسابك نهائياً. إذا كنت مالكاً لمساحة، رح تنحذف المساحة وكل حساباتها ودفعاتها أيضاً.")) return;
    try {
      const { neonClient } = await import("@/lib/neonClient");
      if (!neonClient) throw new Error("Neon غير مهيأ بعد");

      // Server is authoritative: delete the authenticated account/workspace
      // first. Only clear the browser after the RPC succeeds.
      const { error } = await neonClient.rpc("delete_my_account");
      if (error) throw error;

      await clearAllLocalData();
      await signOutNeon().catch(() => undefined);
      window.location.replace("/");
    } catch (error) {
      console.error("[AleppoCenterCash] account deletion failed", error);
      toast.error(error instanceof Error ? error.message : "ما قدرنا نحذف الحساب");
    }
  };

  const saveCloudBackup = async (notify = true) => {
    if (!cloudWorkspace) return null;
    try {
      const result = await createCloudBackup(cloudWorkspace.id);
      if (notify) {
        pushClientNotification("export", "backup", "تم تحديث النسخة السحابية");
        toast.success("انحفظت آخر نسخة سحابية تلقائياً");
      }
      return result;
    } catch (error) {
      console.error("[AleppoCenterCash] automatic backup failed", error);
      if (notify) toast.error("الحفظ الأساسي تم، لكن النسخة الاحتياطية لم تتحدث");
      return null;
    }
  };

  useEffect(() => {
    if (!cloudWorkspace) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      void saveCloudBackup(false);
    }, 5 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [cloudWorkspace?.id]);

  const downloadRestorationFile = async () => {
    if (!cloudWorkspace) return;
    if (backupPassword.length < 8) {
      toast.error("اكتب كلمة مرور الاستعادة أولاً");
      return;
    }
    setBackupBusy(true);
    try {
      const file = await createEncryptedRestorationFile(cloudWorkspace.id, cloudWorkspace.name, backupPassword);
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "aleppo-center-cash-restoration-" + new Date().toISOString().slice(0, 10) + ".json";
      anchor.click();
      URL.revokeObjectURL(url);
      void recordAudit("export", "backup", "ملف استعادة JSON مشفر");
      toast.success("نزلنا ملف الاستعادة المشفر");
    } catch (error) {
      console.error("[AleppoCenterCash] restoration export failed", error);
      const message = error instanceof Error ? error.message : String(error);
      toast.error(message.includes("restore_password_too_short") ? "كلمة مرور الاستعادة لازم تكون 8 أحرف على الأقل" : "ما قدرنا نجهّز ملف الاستعادة");
    } finally {
      setBackupBusy(false);
    }
  };

  const importRestorationFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !cloudWorkspace) return;
    if (backupPassword.length < 8) {
      toast.error("اكتب كلمة مرور الاستعادة أولاً");
      return;
    }
    if (!window.confirm("استيراد الملف سيستبدل الحسابات والدفعات وسجل التعديلات بالحالة الموجودة داخل الملف. متأكد؟")) return;
    setBackupBusy(true);
    try {
      const result = await restoreEncryptedRestorationFile(cloudWorkspace.id, backupPassword, file);
      setBackupPassword("");
      await recordAudit("import", "backup", "تمت استعادة ملف JSON");
      await saveCloudBackup(false);
      toast.success("تمت استعادة ملف الاستعادة. رح نعيد تحميل البيانات الآن.");
      console.info("[AleppoCenterCash] file restore completed", result);
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      console.error("[AleppoCenterCash] restoration file import failed", error);
      const message = error instanceof Error ? error.message : String(error);
      toast.error(
        message.includes("invalid_restore_password") || message.includes("invalid_restoration_password_or_file")
          ? "كلمة المرور غير صحيحة أو ملف الاستعادة غير صالح"
          : message.includes("invalid_backup")
            ? "ملف الاستعادة لا يخص مساحة العمل الحالية"
            : "ما قدرنا نستعيد ملف الاستعادة",
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const saveBackupPassword = async () => {
    if (!cloudWorkspace) return;
    if (backupPassword.length < 8) {
      toast.error("كلمة مرور الاستعادة لازم تكون 8 أحرف على الأقل");
      return;
    }
    setBackupBusy(true);
    try {
      await setCloudRestorePassword(cloudWorkspace.id, backupPassword);
      setBackupPassword("");
      toast.success("انحفظت كلمة مرور الاستعادة");
    } catch (error) {
      console.error("[AleppoCenterCash] restore password save failed", error);
      toast.error("ما قدرنا نحفظ كلمة مرور الاستعادة");
    } finally {
      setBackupBusy(false);
    }
  };

  const restoreFromCloudBackup = async () => {
    if (!cloudWorkspace) return;
    if (backupPassword.length < 8) {
      toast.error("اكتب كلمة مرور الاستعادة");
      return;
    }
    if (!window.confirm("استعادة النسخة ستستبدل الحسابات والدفعات وسجل التعديلات بالحالة المحفوظة. متأكد؟")) return;
    setBackupBusy(true);
    try {
      const result = await restoreCloudBackup(cloudWorkspace.id, backupPassword);
      setBackupPassword("");
      await recordAudit("import", "backup", "تمت استعادة النسخة السحابية");
      await saveCloudBackup(false);
      toast.success("تمت الاستعادة. رح نعيد تحميل البيانات الآن.");
      console.info("[AleppoCenterCash] restore completed", result);
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      console.error("[AleppoCenterCash] restore failed", error);
      const message = error instanceof Error ? error.message : String(error);
      toast.error(message.includes("invalid_restore_password") ? "كلمة مرور الاستعادة غير صحيحة" : message.includes("backup_not_found") ? "ما في نسخة احتياطية محفوظة لهالمساحة بعد" : message.includes("invalid_backup") ? "النسخة الاحتياطية غير صالحة" : "ما قدرنا نستعيد النسخة الاحتياطية");
    } finally {
      setBackupBusy(false);
    }
  };

  const handleLogout = async () => {
    const { neonClient } = await import("@/lib/neonClient");
    if (neonClient) {
      await signOutNeon();
    }
    window.location.reload();
  };

  const copyWorkspaceId = () => {
    if (cloudWorkspace?.id) {
      void navigator.clipboard?.writeText(cloudWorkspace.id);
      toast.success("اننسخ Workspace ID");
    }
  };

  const attemptUnlock = async () => {
    const result = await authenticateKey(keyValue);
    if (result.ok) {
      setIsUnlocked(true);
      setKeyValue("");
    } else toast.error(result.message);
  };

  const commitAccounts = async (
    nextAccounts: Account[],
    deletions?: {
      deletedAccountIds?: { id: string; version?: number }[];
      deletedPaymentIds?: { id: string; version?: number }[];
    },
  ) => {
    if (!cloudWorkspace || !cloudUser) {
      setSyncState("offline");
      toast.error("لا توجد مساحة سحابية متصلة.");
      throw new Error("cloud_required");
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncState("offline");
      toast.error("لا يوجد اتصال بالإنترنت. لم يتم حفظ التعديل.");
      throw new Error("offline");
    }

    await initialCloudSyncRef.current;

    try {
      await syncAccounts(nextAccounts, deletions);
      void saveCloudBackup();
    } catch (error) {
      if (error instanceof WorkspaceUnavailableError) {
        await clearAllLocalData().catch(() => undefined);
        const { neonClient } = await import("@/lib/neonClient");
        await signOutNeon().catch(() => undefined);
        toast.error("مساحة العمل لم تعد موجودة. رجعناك لصفحة الدخول.");
        window.location.replace("/");
        throw error;
      }

      try {
        const recovered = await pullCloudAccounts(cloudWorkspace.id);
        const candidateRemoteIds = new Set(
          nextAccounts
            .flatMap((account) => [account.remoteId, ...account.payments.map((payment) => payment.remoteId)])
            .filter((value): value is string => Boolean(value)),
        );
        const recoveredRemoteIds = new Set(
          recovered
            .flatMap((account) => [account.remoteId, ...account.payments.map((payment) => payment.remoteId)])
            .filter((value): value is string => Boolean(value)),
        );
        const candidateExists = Array.from(candidateRemoteIds).some((id) => recoveredRemoteIds.has(id));
        const hasNewAccount = nextAccounts.some((account) =>
          !accounts.some((previous) => previous.remoteId === account.remoteId) &&
          recovered.some((remote) => remote.remoteId === account.remoteId || (remote.name === account.name && remote.owner === account.owner)),
        );
        if (candidateExists || hasNewAccount) {
          setAccounts(recovered);
          latestSyncedFingerprint.current = JSON.stringify(recovered);
          setSyncState("synced");
          return;
        }
      } catch (recoveryError) {
        console.error("[AleppoCenterCash] cloud recovery after sync failure failed", recoveryError);
      }

      setSyncState("offline");
      throw error;
    }
  };

  const addAccount = async () => {
    if (!newAccountName.trim()) {
      toast.error("اكتب اسم الحساب أولاً");
      return;
    }
    if (newAccountName.trim().length > 160) {
      toast.error("اسم الحساب لازم يكون 160 محرف أو أقل");
      return;
    }
    if (newAccountOwner.trim().length > 160) {
      toast.error("اسم صاحب الحساب لازم يكون 160 محرف أو أقل");
      return;
    }
    if (mutationBusyRef.current) return;

    mutationBusyRef.current = true;
    setMutationBusy(true);
    try {
      if (editingAccountId) {
        const nextAccounts = accounts.map((account) => account.id === editingAccountId ? { ...account, name: newAccountName.trim(), owner: newAccountOwner.trim() } : account);
        await commitAccounts(nextAccounts);
        notifyNativeMutation("update", "account", "تم تعديل حساب " + newAccountName.trim());
        void recordAudit("update", "account", newAccountName.trim(), accounts.find((account) => account.id === editingAccountId)?.remoteId ?? null);
        setEditingAccountId(null);
        setNewAccountName("");
        setNewAccountOwner("");
        setShowAccountModal(false);
        toast.success("تعدّل الحساب بنجاح");
        return;
      }

      const next: Account = { id: Date.now(), remoteId: crypto.randomUUID(), version: 0, name: newAccountName.trim(), owner: newAccountOwner.trim(), accent: ["mint", "violet", "amber", "blue"][accounts.length % 4], payments: [] };
      await commitAccounts([...accounts, next]);
      notifyNativeMutation("create", "account", "تم إنشاء حساب " + next.name);
      void recordAudit("create", "account", next.name, next.remoteId ?? null);
      setNewAccountName("");
      setNewAccountOwner("");
      setShowAccountModal(false);
      toast.success("انضاف الحساب بنجاح");
    } catch (error) {
      console.error("[AleppoCenterCash] account save failed", error);
      const detail = error instanceof Error ? error.message : String(error ?? "unknown_error");
      toast.error((editingAccountId ? "فشل تعديل الحساب: " : "فشل إنشاء الحساب: ") + detail.slice(0, 180));
    } finally {
      mutationBusyRef.current = false;
      setMutationBusy(false);
    }
  };

  const addPayment = async () => {
    const validationError = validatePaymentDraft(paymentDraft);
    if (validationError) { toast.error(validationError); return; }
    if (paymentDraft.name.trim().length > 160) {
      toast.error("اسم الدفعة لازم يكون 160 محرف أو أقل");
      return;
    }
    if (mutationBusyRef.current) return;

    const targetAccountId = paymentAccountId ?? selectedAccountId;
    const targetAccount = accounts.find((account) => account.id === targetAccountId);
    if (!targetAccount) { toast.error("اختار حساب أولاً"); return; }

    mutationBusyRef.current = true;
    setMutationBusy(true);
    try {
      const existingPayment = editingPaymentId ? targetAccount.payments.find((item) => item.id === editingPaymentId) : undefined;
      const payment: Payment = {
        id: editingPaymentId ?? Date.now(),
        remoteId: existingPayment?.remoteId ?? (editingPaymentId ? undefined : crypto.randomUUID()),
        version: existingPayment?.version ?? (editingPaymentId ? undefined : 0),
        name: paymentDraft.name.trim(),
        amount: Number(paymentDraft.amount),
        currency: paymentDraft.currency,
        type: paymentDraft.type,
        date: paymentDraft.date,
      };
      const nextAccounts = accounts.map((account) => account.id === targetAccountId
        ? { ...account, payments: editingPaymentId ? account.payments.map((item) => item.id === editingPaymentId ? payment : item) : [payment, ...account.payments] }
        : account);

      await commitAccounts(nextAccounts);
      notifyNativeMutation(editingPaymentId ? "update" : "create", "payment", (editingPaymentId ? "تم تعديل الدفعة " : "تمت إضافة الدفعة ") + payment.name);
      void recordAudit(editingPaymentId ? "update" : "create", "payment", payment.name, payment.remoteId ?? null);
      setEditingPaymentId(null);
      setPaymentAccountId(null);
      setPaymentDraft({ name: "", amount: "", currency: "SYP", type: "credit", date: new Date().toISOString().slice(0, 10) });
      setShowPaymentModal(false);
      toast.success(editingPaymentId ? "انحفظ تعديل الدفعة" : "انضافت الدفعة للحساب");
    } catch (error) {
      console.error("[AleppoCenterCash] payment save failed", error);
      const detail = error instanceof Error ? error.message : String(error ?? "unknown_error");
      toast.error("فشل حفظ الدفعة: " + detail.slice(0, 180));
    } finally {
      mutationBusyRef.current = false;
      setMutationBusy(false);
    }
  };

  const deletePayment = async (paymentId: number) => {
    if (mutationBusyRef.current) return;
    const payment = selectedAccount?.payments.find((item) => item.id === paymentId);
    if (!payment || !window.confirm(`متأكد بدك تحذف «${payment.name}»؟\\nالحذف نهائي وما في تراجع.`)) return;

    const nextAccounts = accounts.map((account) =>
      account.id === selectedAccountId
        ? { ...account, payments: account.payments.filter((item) => item.id !== paymentId) }
        : account,
    );

    mutationBusyRef.current = true;
    setMutationBusy(true);
    try {
      if (cloudWorkspace && cloudUser) {
        if (!payment.remoteId) {
          console.error("[AleppoCenterCash] delete payment blocked: missing remoteId", payment);
          throw new Error("الدفعة ما انزامنت بعد");
        }

        await verifyWorkspaceAccess(cloudWorkspace.id, cloudUser.id);
        await deletePaymentFromCloud(cloudWorkspace.id, payment.remoteId, payment.version);
      }

      setAccounts(nextAccounts);
      notifyNativeMutation("delete", "payment", "تم حذف الدفعة " + payment.name);
      void recordAudit("delete", "payment", payment.name, payment.remoteId ?? null);
      void saveCloudBackup();
      toast.success("انحذفت الدفعة");
    } catch (error) {
      console.error("[AleppoCenterCash] delete payment failed", error);
      toast.error(error instanceof Error ? error.message : "ما قدرنا نحذف الدفعة");
    } finally {
      mutationBusyRef.current = false;
      setMutationBusy(false);
    }
  };

  const deleteAccount = async (accountId: number) => {
    if (mutationBusyRef.current) return;
    const account = accounts.find((item) => item.id === accountId);
    if (!account || !window.confirm(`متأكد بدك تحذف حساب «${account.name}» وكل دفعاته؟\\nالحذف نهائي وما في تراجع.`)) return;

    const nextAccounts = accounts.filter((item) => item.id !== accountId);

    mutationBusyRef.current = true;
    setMutationBusy(true);
    try {
      if (cloudWorkspace && cloudUser) {
        if (!account.remoteId) {
          console.error("[AleppoCenterCash] delete account blocked: missing remoteId", account);
          throw new Error("الحساب ما انزامن بعد");
        }

        await verifyWorkspaceAccess(cloudWorkspace.id, cloudUser.id);
        await deleteAccountFromCloud(cloudWorkspace.id, account.remoteId, account.version);
      }

      setAccounts(nextAccounts);
      notifyNativeMutation("delete", "account", "تم حذف الحساب " + account.name);
      void recordAudit("delete", "account", account.name, account.remoteId ?? null);
      setSelectedAccountId(nextAccounts[0]?.id ?? 0);
      setView("accounts");
      void saveCloudBackup();
      toast.success("انحذف الحساب وكل حركاته");
    } catch (error) {
      console.error("[AleppoCenterCash] delete account failed", error);
      toast.error(error instanceof Error ? error.message : "ما قدرنا نحذف الحساب من السحابة");
    } finally {
      mutationBusyRef.current = false;
      setMutationBusy(false);
    }
  };

  const openPaymentFromDashboard = () => {
    if (!accounts.length) {
      toast.error("أضف حساب أولاً قبل تسجيل دفعة");
      return;
    }
    setEditingPaymentId(null);
    setPaymentAccountId(accounts[0].id);
    setShowPaymentModal(true);
  };

  const openPaymentEditor = (payment: Payment) => {
    setEditingPaymentId(payment.id);
    setPaymentAccountId(null);
    setPaymentDraft({ name: payment.name, amount: String(payment.amount), currency: payment.currency, type: payment.type, date: payment.date });
    setShowPaymentModal(true);
  };

  const exportBackup = () => {
    if (!cloudWorkspace) {
      toast.error("لا توجد مساحة سحابية متصلة.");
      return;
    }
    setShowBackupModal(true);
    setShowProfileMenu(false);
  };

  const exportPng = (accountId: number) => {
    const account = accounts.find((item) => item.id === accountId);
    const reportPalette = getReportPalette(theme);
    const reportAccent = reportPalette.accent;
    const reportAccentSoft = reportPalette.accentSoft;
    if (!account) { toast.error("الحساب غير موجود"); return; }
    const reportDate = new Date().toISOString().slice(0, 10);
    const recentPayments = [...account.payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    const totalsByCurrency = (["SYP", "USD"] as Currency[]).map((currency) => {
      const payments = account.payments.filter((payment) => payment.currency === currency);
      const credit = payments.filter((payment) => payment.type === "credit").reduce((sum, payment) => sum + payment.amount, 0);
      const debit = payments.filter((payment) => payment.type === "debit").reduce((sum, payment) => sum + payment.amount, 0);
      return { currency, credit, debit, balance: credit - debit };
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 1180;
    const context = canvas.getContext("2d");
    if (!context) { toast.error("ما قدرنا نجهّز صورة التقرير"); return; }
    const right = (text: string, x: number, y: number, font: string, color = reportPalette.text) => { context.font = font; context.fillStyle = color; context.textAlign = "right"; context.direction = "rtl"; context.fillText(text, x, y); };
    const line = (y: number) => { context.strokeStyle = reportPalette.border; context.lineWidth = 2; context.beginPath(); context.moveTo(70, y); context.lineTo(1130, y); context.stroke(); };
    context.fillStyle = reportPalette.background; context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = reportAccent; context.fillRect(0, 0, canvas.width, 12);
    right("Aleppo Center Cash", 1130, 65, "700 28px Cairo, Arial, sans-serif", reportAccent);
    right("تقرير حساب", 1130, 100, "600 20px Cairo, Arial, sans-serif", reportPalette.muted);
    line(125);
    right("الحساب: " + account.name, 1130, 165, "700 22px Cairo, Arial, sans-serif");
    if (account.owner) right("صاحب الحساب: " + account.owner, 1130, 200, "400 18px Cairo, Arial, sans-serif", reportPalette.muted);
    right("التاريخ: " + new Intl.DateTimeFormat("ar-SY").format(new Date()), 1130, 235, "400 18px Cairo, Arial, sans-serif", reportPalette.muted);
    line(265);
    right("الإجماليات", 1130, 305, "700 21px Cairo, Arial, sans-serif", reportAccent);
    const totalRows = [["ل.س — له", formatAmount(totalsByCurrency[0].credit, "SYP")], ["ل.س — عليه", formatAmount(totalsByCurrency[0].debit, "SYP")], ["ل.س — الرصيد", formatAmount(totalsByCurrency[0].balance, "SYP")], ["$ — له", formatAmount(totalsByCurrency[1].credit, "USD")], ["$ — عليه", formatAmount(totalsByCurrency[1].debit, "USD")], ["$ — الرصيد", formatAmount(totalsByCurrency[1].balance, "USD")]];
    context.fillStyle = reportAccentSoft; context.fillRect(70, 330, 1060, 215);
    totalRows.forEach(([label, value], index) => { const y = 365 + index * 32; const balance = index === 2 || index === 5; right(label, 1085, y, "400 17px Cairo, Arial, sans-serif", balance ? reportAccent : reportPalette.muted); right(value, 620, y, balance ? "700 17px Cairo, Arial, sans-serif" : "600 17px Cairo, Arial, sans-serif", balance ? reportPalette.positive : reportPalette.text); });
    line(575);
    right("آخر الدفعات (" + recentPayments.length + ")", 1130, 620, "700 21px Cairo, Arial, sans-serif", reportAccent);
    context.fillStyle = reportAccentSoft; context.fillRect(70, 645, 1060, 44);
    right("تاريخ", 1085, 673, "700 15px Cairo, Arial, sans-serif", reportPalette.muted); right("وصف", 820, 673, "700 15px Cairo, Arial, sans-serif", reportPalette.muted); right("مبلغ", 455, 673, "700 15px Cairo, Arial, sans-serif", reportPalette.muted); right("نوع", 180, 673, "700 15px Cairo, Arial, sans-serif", reportPalette.muted);
    recentPayments.forEach((payment, index) => { const y = 725 + index * 62; if (index % 2 === 0) { context.fillStyle = reportPalette.surfaceAlt; context.fillRect(70, y - 30, 1060, 62); } right(formatDate(payment.date), 1085, y, "400 15px Cairo, Arial, sans-serif"); right(payment.name, 820, y, "400 15px Cairo, Arial, sans-serif"); right(formatAmount(payment.amount, payment.currency), 455, y, "600 15px Cairo, Arial, sans-serif"); right(payment.type === "credit" ? "له" : "عليه", 180, y, "700 15px Cairo, Arial, sans-serif", payment.type === "credit" ? reportPalette.positive : reportPalette.negative); });
    line(1050); right("Aleppo Center Cash — تقرير من البيانات السحابية", 600, 1090, "400 13px Cairo, Arial, sans-serif", reportPalette.muted);
    const anchor = document.createElement("a"); anchor.href = canvas.toDataURL("image/png"); anchor.download = "aleppo-center-cash-" + account.name.replace(/[^a-zA-Z0-9\u0600-\u06FF]+/g, "-") + "-" + reportDate + ".png"; anchor.click();
    void (async () => {
      await recordAudit("export", "backup", "تقرير PNG — " + account.name);
      await saveCloudBackup(false);
    })();
    toast.success("نزلنا تقرير الحساب كصورة PNG");
  };

  const exportPdf = async (accountId: number) => {
    const account = accounts.find((item) => item.id === accountId);
    const reportPalette = getReportPalette(theme);
    const reportAccent = reportPalette.accent;
    const reportAccentSoft = reportPalette.accentSoft;
    if (!account) { toast.error("الحساب غير موجود"); return; }
    const dateStamp = new Date().toISOString().slice(0, 10);
    const recentPayments = [...account.payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    const totalsByCurrency = (["SYP", "USD"] as Currency[]).map((currency) => {
      const payments = account.payments.filter((payment) => payment.currency === currency);
      const credit = payments.filter((payment) => payment.type === "credit").reduce((sum, payment) => sum + payment.amount, 0);
      const debit = payments.filter((payment) => payment.type === "debit").reduce((sum, payment) => sum + payment.amount, 0);
      return { currency, credit, debit, balance: credit - debit };
    });
    const rows = recentPayments.map((payment) => `
      <tr>
        <td style="padding:6px 8px;border-bottom:1px solid ${reportPalette.border};">${escapeHtml(formatDate(payment.date))}</td>
        <td style="padding:6px 8px;border-bottom:1px solid ${reportPalette.border};">${escapeHtml(payment.name)}</td>
        <td style="padding:6px 8px;border-bottom:1px solid ${reportPalette.border};">${escapeHtml(formatAmount(payment.amount, payment.currency))}</td>
        <td style="padding:6px 8px;border-bottom:1px solid ${reportPalette.border};color:${payment.type === "credit" ? reportPalette.positive : reportPalette.negative};">${payment.type === "credit" ? "له" : "عليه"}</td>
      </tr>
    `).join("");
    const report = document.createElement("div");
    report.dir = "rtl";
    report.lang = "ar";
    report.style.cssText = `position:fixed;left:-10000px;top:0;width:600px;height:760px;padding:24px;background:${reportPalette.background};color:${reportPalette.text};font-family:Cairo,Arial,sans-serif;direction:rtl;box-sizing:border-box;`;
    report.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:10px;margin-bottom:14px;border-bottom:2px solid ${reportAccent};">
        <h1 style="margin:0;font-size:18px;color:${reportAccent};">Aleppo Center Cash</h1>
        <span style="font-size:12px;color:${reportPalette.muted};">تقرير حساب</span>
      </div>
      <table style="width:100%;font-size:11px;margin-bottom:12px;border-collapse:collapse;">
        <tr><td style="color:${reportPalette.muted};padding:2px 0;">الحساب:</td><td style="font-weight:600;padding:2px 0;">${escapeHtml(account.name)}</td></tr>
        ${account.owner ? `<tr><td style="color:${reportPalette.muted};padding:2px 0;">صاحب الحساب:</td><td style="padding:2px 0;">${escapeHtml(account.owner)}</td></tr>` : ""}
        <tr><td style="color:${reportPalette.muted};padding:2px 0;">التاريخ:</td><td style="padding:2px 0;">${escapeHtml(new Intl.DateTimeFormat("ar-SY").format(new Date()))}</td></tr>
      </table>
      <div style="padding:10px 12px;margin-bottom:12px;background:${reportAccentSoft};border-radius:8px;">
        <h3 style="margin:0 0 6px;font-size:13px;color:${reportAccent};">الإجماليات</h3>
        <table style="width:100%;font-size:10px;border-collapse:collapse;">
          <tr><td style="color:${reportPalette.muted};padding:2px 0;">ل.س — له:</td><td style="font-weight:600;padding:2px 0;">${escapeHtml(formatAmount(totalsByCurrency[0].credit, "SYP"))}</td></tr>
          <tr><td style="color:${reportPalette.muted};padding:2px 0;">ل.س — عليه:</td><td style="font-weight:600;padding:2px 0;">${escapeHtml(formatAmount(totalsByCurrency[0].debit, "SYP"))}</td></tr>
          <tr><td style="color:${reportAccent};font-weight:600;padding:2px 0;">ل.س — الرصيد:</td><td style="color:${reportPalette.positive};font-weight:700;padding:2px 0;">${escapeHtml(formatAmount(totalsByCurrency[0].balance, "SYP"))}</td></tr>
          <tr><td colspan="2" style="height:4px;"></td></tr>
          <tr><td style="color:${reportPalette.muted};padding:2px 0;">$ — له:</td><td style="font-weight:600;padding:2px 0;">${escapeHtml(formatAmount(totalsByCurrency[1].credit, "USD"))}</td></tr>
          <tr><td style="color:${reportPalette.muted};padding:2px 0;">$ — عليه:</td><td style="font-weight:600;padding:2px 0;">${escapeHtml(formatAmount(totalsByCurrency[1].debit, "USD"))}</td></tr>
          <tr><td style="color:${reportAccent};font-weight:600;padding:2px 0;">$ — الرصيد:</td><td style="color:${reportPalette.positive};font-weight:700;padding:2px 0;">${escapeHtml(formatAmount(totalsByCurrency[1].balance, "USD"))}</td></tr>
        </table>
      </div>
      <h3 style="margin:0 0 6px;font-size:13px;color:${reportAccent};">آخر الدفعات (${recentPayments.length})</h3>
      <table style="width:100%;border-collapse:collapse;font-size:9px;">
        <thead><tr style="background:${reportAccentSoft};">
          <th style="padding:4px;text-align:right;color:${reportPalette.muted};">تاريخ</th>
          <th style="padding:4px;text-align:right;color:${reportPalette.muted};">وصف</th>
          <th style="padding:4px;text-align:right;color:${reportPalette.muted};">مبلغ</th>
          <th style="padding:4px;text-align:right;color:${reportPalette.muted};">نوع</th>
        </tr></thead>
        <tbody>${rows || `<tr><td colspan="4" style="padding:8px;text-align:center;color:${reportPalette.muted};">لا توجد دفعات</td></tr>`}</tbody>
      </table>
      <p style="margin:12px 0 0;padding-top:6px;border-top:1px solid ${reportPalette.border};font-size:9px;color:${reportPalette.muted};text-align:center;">Aleppo Center Cash — تقرير من البيانات السحابية</p>
    `.trim();
    document.body.appendChild(report);
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      await pdf.html(report, { x: 24, y: 24, width: 547, windowWidth: 600, autoPaging: "text" });
      pdf.save("aleppo-center-cash-" + account.name.replace(/[^a-zA-Z0-9\u0600-\u06FF]+/g, "-") + "-" + dateStamp + ".pdf");
      await recordAudit("export", "backup", "تقرير PDF — " + account.name);
      await saveCloudBackup(false);
      toast.success("نزلنا تقرير الحساب كملف PDF");
    } catch {
      toast.error("ما قدرنا نجهّز ملف PDF، جرّب مرة تانية");
    } finally {
      report.remove();
    }
  };
  if (!isUnlocked) {
    return (
      <main className="login-shell" dir="rtl">
        <div className="login-ambient ambient-one" />
        <div className="login-ambient ambient-two" />
        <section className="login-card">
          <div className="brand-mark large"><img src="/redro-mark.svg" alt="Redro" /></div>
          <div className="eyebrow">ALEPPO CENTER CASH <span>•</span> CLOUD ONLY</div>
          <h1>حساباتك، مرتّبة<br /><em>وبلا وجع راس.</em></h1>
          <p className="login-copy">دفتر حساباتك التجاري بمكان واحد. سريع، واضح، ومحفوظ على السحابة.</p>
          <div className="login-divider"><span>الدخول للمساحة الخاصة</span></div>
          <label className="field-label" htmlFor="key">مفتاح الدخول</label>
          <div className="key-input-wrap">
            <LockKeyhole size={17} />
            <input id="key" type="password" value={keyValue} onChange={(event) => setKeyValue(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void attemptUnlock(); }} placeholder="اكتب المفتاح هون" autoFocus />
          </div>
          <button className="primary-btn full" onClick={() => void attemptUnlock()}>فوت على الحسابات <ArrowLeft size={17} /></button>
          <div className="privacy-note"><ShieldCheck size={16} /> هذا المفتاح حماية بسيطة، مو تشفير كامل</div>
        </section>
        <footer className="login-footer">Aleppo Center Cash <span>A Redro Product · © 2026</span></footer>
      </main>
    );
  }

  return (
    <main className="app-shell" dir="rtl">
      <DesktopSidebar
        view={view}
        accountsCount={accounts.length}
        workspaceName={cloudWorkspace?.name}
        workspaceId={cloudWorkspace?.id}
        email={cloudUser?.email}
        theme={theme}
        onNavigate={(nextView) => setView(nextView)}
        onToggleTheme={() => toggleTheme?.()}
        onBackup={() => setShowBackupModal(true)}
        onExportFile={() => void exportBackup()}
        onCredits={() => setLocation("/credits")}
        onCopyWorkspace={copyWorkspaceId}
        onOpenWorkspaceManager={() => setShowWorkspaceManager(true)}
        onDeleteWorkspace={() => void resetEverything()}
        onDeleteAccount={() => void deleteAccountData()}
        onLogout={() => void handleLogout()}
      />
      <aside className={`sidebar mobile-sidebar ${showMobileNav ? "open" : ""}`}>
        <div className="sidebar-top">
          <div className="brand-lockup">
            <div className="brand-mark"><img src="/redro-mark.svg" alt="Redro" /></div>
            <div><strong>Aleppo Center</strong><span>cash book</span><small className="app-parent-brand">A REDRO PRODUCT</small></div>
          </div>
          <button className="close-mobile" onClick={() => setShowMobileNav(false)} aria-label="إغلاق القائمة"><X size={20} /></button>
        </div>
        <button className="workspace-switcher" title="إدارة مساحات العمل" onClick={() => { setShowWorkspaceManager(true); setShowMobileNav(false); }}><div className="workspace-avatar">AC</div><div><span>المساحة الحالية</span><strong>{cloudWorkspace?.name ?? "مركز حلب"}</strong><small className="workspace-id" dir="ltr">{cloudWorkspace?.id ?? "محلي"}</small></div><ChevronDown size={15} /></button>
        <div className="nav-group-label">التنقّل</div>
        <nav className="main-nav">
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = view === id || (id === "accounts" && view === "account");
            return <motion.button key={id} className={active ? "active" : ""} onClick={() => { setView(id); setShowMobileNav(false); }} whileHover={shouldReduceMotion ? undefined : { x: -3 }} whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}>
              {active && <motion.span className="mobile-nav-active-indicator" layoutId="mobile-nav-active" transition={{ type: "spring", stiffness: 420, damping: 34 }} aria-hidden="true" />}
              <Icon size={18} /><span>{label}</span>{id === "accounts" && <b>{accounts.length}</b>}
            </motion.button>;
          })}
        </nav>
        <div className="sidebar-spacer" />
        <div className="local-card"><div className="local-card-icon"><ShieldCheck size={17} /></div><div><strong>سحابي وآمن</strong><span>البيانات محفوظة في Neon</span></div><Check size={16} className="check-icon" /></div>
        <div className="profile-menu-wrapper">
          <button className="sidebar-profile" onClick={() => setShowProfileMenu((current) => !current)} aria-expanded={showProfileMenu} aria-haspopup="menu">
            <div className="profile-avatar">{cloudUser?.email?.[0]?.toUpperCase() ?? "م"}</div>
            <div><strong>{cloudWorkspace?.name ?? "مركز حلب"}</strong><span>{cloudUser?.email ?? "حساب المالك"}</span></div>
            <MoreHorizontal size={17} />
          </button>
          {showProfileMenu && (
            <div className="profile-menu" role="menu">
              <div className="profile-menu-item info">
                <span>📧 البريد</span>
                <strong dir="ltr">{cloudUser?.email ?? "—"}</strong>
              </div>
              <div className="profile-menu-item info">
                <span>🏪 Workspace</span>
                <strong>{cloudWorkspace?.name ?? "مركز حلب"}</strong>
              </div>
              <button className="profile-menu-item" onClick={copyWorkspaceId} disabled={!cloudWorkspace?.id} role="menuitem">
                <span>🆔 Workspace ID</span>
                <strong dir="ltr" className="mono">{cloudWorkspace?.id?.slice(0, 8) ?? "—"}{cloudWorkspace?.id ? "…" : ""}</strong>
                <Copy size={14} />
              </button>
              <button className="profile-menu-item" onClick={() => { toggleTheme?.(); }} role="menuitem"><span>{theme === "dark" ? "☀️ الوضع الفاتح" : theme === "gold" ? "✨ الوضع الذهبي" : theme === "red" ? "🔴 أحمر وفحمي" : theme === "yellow-black" ? "🟡 Yellow & Black" : "🌙 الوضع الداكن"}</span>{theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}</button>
              <button className="profile-menu-item" onClick={() => { setShowBackupModal(true); setShowProfileMenu(false); }} role="menuitem">
                <span>🛡️ النسخ والاستعادة</span>
                <ShieldCheck size={14} />
              </button>
              <button className="profile-menu-item" onClick={() => void exportBackup()} role="menuitem">
                <span>💾 ملف استعادة JSON</span>
                <Download size={14} />
              </button>
              <button className="profile-menu-item" onClick={() => { setLocation("/credits"); }} role="menuitem">
                <span>👥 فريق التطوير</span>
                <Heart size={14} />
              </button>
              {cloudWorkspace && (
                <>
                  <div className="profile-menu-divider" />
                  <button className="profile-menu-item danger" onClick={() => void resetEverything()} role="menuitem">
                    <span>🗑️ حذف مساحة العمل نهائياً</span>
                    <Trash2 size={14} />
                  </button>
                </>
              )}
              <div className="profile-menu-divider" />
              <button className="profile-menu-item danger" onClick={() => void deleteAccountData()} role="menuitem">
                <span>🧹 مسح بيانات الجهاز وتسجيل الخروج</span>
                <LogOut size={14} />
              </button>
              <button className="profile-menu-item" onClick={() => void handleLogout()} role="menuitem">
                <span>🚪 تسجيل الخروج</span>
                <LogOut size={14} />
              </button>
            </div>
          )}
        </div>
      </aside>
      <section className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setShowMobileNav(true)} aria-label="فتح القائمة"><Menu size={21} /></button>
          <div className="breadcrumb"><span>مركز حلب</span><span className="breadcrumb-separator">/</span><strong>{view === "dashboard" ? "نظرة عامة" : view === "accounts" ? "الحسابات" : view === "activity" ? "التعديلات" : view === "invoice" ? "صانع الفواتير" : view === "manual" ? "دليل الاستخدام" : view === "updates" ? "التحديثات" : view === "settings" ? "الإعدادات" : view === "banknotes" ? "الأوراق النقدية" : selectedAccount?.name}</strong></div>
          <div className="topbar-actions"><div className={`saved-state sync-${syncState}`} title="حالة اتصال Neon">{syncState === "synced" ? <Wifi size={15} /> : <WifiOff size={15} />}<span className="saved-dot" /> {syncState === "syncing" ? "جاري الاتصال بـ Neon…" : syncState === "synced" ? "متصل بـ Neon" : syncState === "offline" ? "غير متصل بـ Neon" : syncState === "conflict" ? "تعارض في السحابة" : "فحص اتصال Neon…"}</div><div className="notification-wrapper" ref={notificationWrapperRef}>
            <button className="icon-btn" onClick={() => setShowNotifications((current) => !current)} aria-label="الإشعارات" aria-expanded={showNotifications} aria-haspopup="true">
              <Bell size={18} />
              {unreadNotificationCount > 0 && <span className="notification-dot" />}
            </button>
            {showNotifications && (
              <div className="notification-panel" role="dialog" aria-label="الإشعارات">
                <div className="notification-panel-head">
                  <div className="notification-panel-title">
                    <strong>الإشعارات</strong>
                    <span>{unreadNotificationCount > 0 ? unreadNotificationCount + " غير مقروء" : notifications.length ? notifications.length + " إشعار محفوظ" : "ما في إشعارات لسا"}</span>
                  </div>
                  <div className="notification-panel-actions">
                    {unreadNotificationCount > 0 && <button onClick={markNotificationsRead}>قراءة الكل</button>}
                    <button className="notification-close" onClick={() => setShowNotifications(false)} aria-label="إغلاق الإشعارات" title="إغلاق"><X size={16} /></button>
                  </div>
                </div>
                <div className="notification-list">
                  {notifications.length === 0 ? (
                    <div className="notification-empty"><Bell size={22} /><strong>ما في إشعارات لسا</strong><span>رح تظهر هون إضافات الحسابات وتعديلات الدفعات والتنبيهات المهمة.</span></div>
                  ) : (
                    notifications.map((notification) => (
                      <button key={notification.id} className={"notification-item " + (notification.read ? "" : "unread")} onClick={() => { markNotificationsRead(); setShowNotifications(false); setView("activity"); }}>
                        <div className={"notification-icon " + (notification.entity === "account" ? "account" : notification.entity === "payment" ? "payment" : "activity")}>
                          {notification.entity === "account" ? <WalletCards size={16} /> : notification.entity === "payment" ? <CircleDollarSign size={16} /> : <Activity size={16} />}
                        </div>
                        <div className="notification-copy">
                          <strong>{notification.title}</strong>
                          <span>{notification.detail}</span>
                          <small>{new Intl.DateTimeFormat("ar-SY", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(notification.createdAt))}</small>
                        </div>
                        {!notification.read && <i />}
                      </button>
                    ))
                  )}
                </div>
                {notifications.length > 0 && <button className="notification-footer" onClick={() => { markNotificationsRead(); setShowNotifications(false); setView("activity"); }}>عرض سجل التعديلات <ArrowLeft size={14} /></button>}
              </div>
            )}
          </div><div className="top-avatar">م</div></div>
        </header>

        <div className="content-wrap">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view + (view === "account" ? "-" + (selectedAccount?.id ?? "") : "")}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: "easeOut" }}
            >
              {view === "dashboard" && <DashboardView accounts={accounts} totals={totals} currency={dashboardCurrency} reduceMotion={Boolean(shouldReduceMotion)} onToggleCurrency={() => setDashboardCurrency((current) => current === "SYP" ? "USD" : "SYP")} onOpenAccount={openAccount} onAddPayment={openPaymentFromDashboard} onGoAccounts={() => setView("accounts")} onGoInvoice={() => setView("invoice")} />}
              {view === "accounts" && <AccountsView accounts={filteredAccounts} searchTerm={searchTerm} setSearchTerm={setSearchTerm} onOpenAccount={openAccount} onAddAccount={() => setShowAccountModal(true)} />}
              {view === "banknotes" && <DollarBanknotes workspaceId={cloudWorkspace?.id} userId={cloudUser?.id} accounts={accounts} />}
              {view === "activity" && <ActivityView workspaceId={cloudWorkspace?.id} currentUserId={cloudUser?.id} />}
              {view === "invoice" && <InvoiceMaker accounts={accounts} onBack={() => setView("dashboard")} settingsLogo={sharedInvoiceLogo} onSaveSettingsLogo={saveSharedInvoiceLogo} invoiceLogoCircleColor={logoCircleColor} invoiceTheme={invoiceTheme} onSaveInvoiceTheme={saveInvoiceTheme} />}
              {view === "manual" && <Manual onBack={() => setView("dashboard")} onNavigate={(destination) => setView(destination)} />}
              {view === "updates" && <Updates onBack={() => setView("dashboard")} />}
              {view === "settings" && <SettingsView userId={cloudUser?.id} theme={theme} setTheme={setTheme} workspaceName={cloudWorkspace?.name} workspaceId={cloudWorkspace?.id} workspaceRole={cloudWorkspace?.role} email={cloudUser?.email} syncState={syncState} unreadNotifications={unreadNotificationCount} sharedInvoiceLogo={sharedInvoiceLogo} onSaveSharedInvoiceLogo={saveSharedInvoiceLogo} logoCircleColor={logoCircleColor} onSaveLogoCircleColor={saveLogoCircleColor} onMarkNotificationsRead={markNotificationsRead} onBackup={() => setShowBackupModal(true)} onExportFile={() => void downloadRestorationFile()} onCopyWorkspace={copyWorkspaceId} onOpenWorkspaceManager={() => setShowWorkspaceManager(true)} onLogout={() => void handleLogout()} />}
              {view === "account" && selectedAccount && <AccountDetail account={selectedAccount} onBack={() => setView("accounts")} onEditAccount={() => openAccountEditor(selectedAccount)} onDeleteAccount={() => deleteAccount(selectedAccount.id)} onAddPayment={() => { setEditingPaymentId(null); setPaymentAccountId(selectedAccount.id); setShowPaymentModal(true); }} onEditPayment={openPaymentEditor} onDeletePayment={deletePayment} onExportPdf={() => void exportPdf(selectedAccount.id)} onExportPng={() => exportPng(selectedAccount.id)} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {showWorkspaceManager && cloudWorkspace && (
        <WorkspaceManager
          currentWorkspaceId={cloudWorkspace.id}
          workspaces={availableWorkspaces}
          onClose={() => setShowWorkspaceManager(false)}
          onSwitch={async (workspace) => {
            setShowWorkspaceManager(false);
            setShowMobileNav(false);
            if (onSwitchWorkspace) await onSwitchWorkspace(workspace);
          }}
          onCreate={async (name) => {
            if (!onCreateWorkspace) return;
            setShowWorkspaceManager(false);
            await onCreateWorkspace(name);
          }}
          onJoin={async (workspaceId) => {
            if (!onJoinWorkspace) return;
            setShowWorkspaceManager(false);
            await onJoinWorkspace(workspaceId);
          }}
          onDelete={async () => {
            setShowWorkspaceManager(false);
            if (onDeleteWorkspace) await onDeleteWorkspace();
            else await resetEverything();
          }}
        />
      )}
      {showMobileNav && <button className="mobile-overlay" onClick={() => setShowMobileNav(false)} aria-label="إغلاق القائمة" />}

      {showBackupModal && <Modal title="النسخ والاستعادة" onClose={() => { if (!backupBusy) { setShowBackupModal(false); setBackupPassword(""); } }}><div className="modal-form">
        <div className="privacy-note"><ShieldCheck size={16} /> النسخة السحابية خاصة بمساحة العمل، وملف JSON يُحفظ مشفراً بكلمة مرور الاستعادة.</div>
        <label>كلمة مرور الاستعادة<input type="password" value={backupPassword} onChange={(event) => setBackupPassword(event.target.value)} placeholder="8 أحرف أو أكثر" disabled={backupBusy} /></label>
        <button className="primary-btn full" onClick={() => void saveBackupPassword()} disabled={backupBusy}>حفظ كلمة مرور الاستعادة <LockKeyhole size={16} /></button>
        <button className="secondary-btn full" onClick={() => void downloadRestorationFile()} disabled={backupBusy}>تنزيل ملف استعادة JSON مشفر <Download size={16} /></button>
        <button className="secondary-btn full" onClick={() => void saveCloudBackup()} disabled={backupBusy}>إنشاء نسخة سحابية الآن <ShieldCheck size={16} /></button>
        <button className="secondary-btn full" onClick={() => restorationFileInputRef.current?.click()} disabled={backupBusy}>استيراد ملف استعادة JSON <Download size={16} /></button>
        <input ref={restorationFileInputRef} type="file" accept=".json,application/json" onChange={(event) => void importRestorationFile(event)} style={{ display: "none" }} />
        <button className="danger-btn full" onClick={() => void restoreFromCloudBackup()} disabled={backupBusy}>استعادة آخر نسخة سحابية <ArrowLeft size={16} /></button>
        <small>ملف JSON لا يحتوي كلمة مرور تسجيل الدخول أو مفاتيح Neon. محتواه المحاسبي مشفّر محلياً بـ AES-GCM.</small>
      </div></Modal>}
      {showPaymentModal && <Modal title={editingPaymentId ? "تعديل الدفعة" : "دفعة جديدة"} onClose={() => { setShowPaymentModal(false); setEditingPaymentId(null); setPaymentAccountId(null); }}><div className="modal-form">
        {view === "dashboard" && !editingPaymentId && paymentAccountId !== null && (
          <label>
            الحساب
            <select
              value={paymentAccountId}
              onChange={(event) => setPaymentAccountId(Number(event.target.value))}
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}{account.owner ? " — " + account.owner : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>اسم الدفعة<input value={paymentDraft.name} onChange={(event) => setPaymentDraft({ ...paymentDraft, name: event.target.value })} placeholder="مثلاً: دفعة بضاعة" /></label><div className="form-grid"><label>المبلغ<input type="number" min={paymentDraft.currency === "USD" ? "0.01" : "1"} step={paymentDraft.currency === "USD" ? "0.01" : "1"} value={paymentDraft.amount} onChange={(event) => setPaymentDraft({ ...paymentDraft, amount: event.target.value })} placeholder={paymentDraft.currency === "USD" ? "0.00" : "0"} /></label><label>العملة<select value={paymentDraft.currency} onChange={(event) => setPaymentDraft({ ...paymentDraft, currency: event.target.value as Currency })}><option value="SYP">ليرة سورية</option><option value="USD">دولار</option></select></label></div><label>التاريخ<input type="date" value={paymentDraft.date} onChange={(event) => setPaymentDraft({ ...paymentDraft, date: event.target.value })} /></label><div className="type-picker"><span>نوع الحركة</span><div><button className={paymentDraft.type === "credit" ? "selected credit" : ""} onClick={() => setPaymentDraft({ ...paymentDraft, type: "credit" })}><ArrowDownLeft size={16} /> له <small>إنت مدين له</small></button><button className={paymentDraft.type === "debit" ? "selected debit" : ""} onClick={() => setPaymentDraft({ ...paymentDraft, type: "debit" })}><ArrowUpRight size={16} /> عليه <small>هو مدين إلك</small></button></div></div><button className="primary-btn full" disabled={mutationBusy} onClick={addPayment}>{mutationBusy ? "جار الحفظ…" : editingPaymentId ? "حفظ التعديل" : "حفظ الدفعة"} <Check size={17} /></button></div></Modal>}
      {showAccountModal && <Modal title={editingAccountId ? "تعديل الحساب" : "إضافة حساب جديد"} onClose={() => { setShowAccountModal(false); setEditingAccountId(null); setNewAccountName(""); setNewAccountOwner(""); }}><div className="modal-form"><label>اسم الحساب<input value={newAccountName} onChange={(event) => setNewAccountName(event.target.value)} placeholder="مثلاً: محل أبو علي" autoFocus /></label><label>اسم صاحب الحساب <span className="field-optional">اختياري</span><input value={newAccountOwner} onChange={(event) => setNewAccountOwner(event.target.value)} placeholder="مثلاً: أحمد العلي (اختياري)" /></label><button className="primary-btn full" disabled={mutationBusy} onClick={addAccount}>{mutationBusy ? "جار الحفظ…" : editingAccountId ? "حفظ التعديل" : "إضافة الحساب"} <Plus size={17} /></button></div></Modal>}
    </main>
  );
}

function DashboardView({ accounts, totals, currency, reduceMotion, onToggleCurrency, onOpenAccount, onAddPayment, onGoAccounts, onGoInvoice }: { accounts: Account[]; totals: Record<Currency, { credit: number; debit: number }>; currency: Currency; reduceMotion: boolean; onToggleCurrency: () => void; onOpenAccount: (id: number) => void; onAddPayment: () => void; onGoAccounts: () => void; onGoInvoice: () => void }) {
  const today = new Date();
  const todayLabel = new Intl.DateTimeFormat("ar-SY", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(today);
  const recentPayments = accounts.flatMap((account) => account.payments.map((payment) => ({ ...payment, accountName: account.name }))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const dayKey = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  const paymentDayKey = (value: string) => {
    const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "" : dayKey(parsed);
  };
  const trendDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - index));
    const key = dayKey(date);
    const net = accounts.flatMap((account) => account.payments)
      .filter((payment) => payment.currency === currency && paymentDayKey(payment.date) === key)
      .reduce((sum, payment) => sum + (payment.type === "credit" ? payment.amount : -payment.amount), 0);
    return { key, label: new Intl.DateTimeFormat("ar-SY", { weekday: "short" }).format(date), net };
  });
  const maxTrend = Math.max(1, ...trendDays.map((day) => Math.abs(day.net)));
  const trendPoints = trendDays.map((day, index) => ({ x: 28 + index * 107, y: 76 - (day.net / maxTrend) * 47 }));
  const trendLine = trendPoints.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = trendPoints[index - 1];
    const middle = (previous.x + point.x) / 2;
    return path + ` C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
  }, "");
  const trendArea = trendLine + ` L ${trendPoints[trendPoints.length - 1].x} 76 L ${trendPoints[0].x} 76 Z`;
  const sevenDayNet = trendDays.reduce((sum, day) => sum + day.net, 0);
  const paymentCount = accounts.reduce((sum, account) => sum + account.payments.length, 0);
  const currencyPaymentCount = accounts.reduce((sum, account) => sum + account.payments.filter((payment) => payment.currency === currency).length, 0);

  return <div className="page-enter dashboard-page">
    <div className="page-heading dashboard-heading">
      <div><div className="eyebrow">{todayLabel}</div><h1>أهلاً بك في <span>مركز حلب</span></h1><p>كل حساباتك وحركاتك المالية بلمحة واحدة.</p></div>
      <button className="primary-btn" onClick={onAddPayment}><Plus size={18} /> تسجيل دفعة جديدة</button>
    </div>

    <div className="dashboard-quick-actions" aria-label="إجراءات سريعة">
      <button className="dashboard-quick-action featured" onClick={onAddPayment}><span className="dashboard-quick-icon"><Plus size={18} /></span><span><strong>تسجيل دفعة</strong><small>إضافة حركة له أو عليه</small></span><ArrowLeft size={16} /></button>
      <button className="dashboard-quick-action" onClick={onGoAccounts}><span className="dashboard-quick-icon"><WalletCards size={18} /></span><span><strong>إدارة الحسابات</strong><small>عرض وإضافة الحسابات</small></span><ArrowLeft size={16} /></button>
      <button className="dashboard-quick-action" onClick={onGoInvoice}><span className="dashboard-quick-icon"><FileText size={18} /></span><span><strong>إنشاء فاتورة</strong><small>فتح صانع الفواتير</small></span><ArrowLeft size={16} /></button>
    </div>

    <motion.div className="hero-summary" initial={reduceMotion ? false : { opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: reduceMotion ? 0 : 0.38, ease: "easeOut" }}>
      <div className="summary-copy"><span className="summary-kicker">الرصيد الصافي الإجمالي</span><AnimatePresence mode="wait" initial={false}><motion.div key={currency} className="big-total" initial={reduceMotion ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? undefined : { opacity: 0, y: -7 }} transition={{ duration: reduceMotion ? 0 : 0.16 }}>{formatAmount(totals[currency].credit - totals[currency].debit, currency)}</motion.div></AnimatePresence><div className="summary-meta"><span>محسوب من الحركات المسجّلة فقط</span></div></div>
      <div className="summary-orbit"><div className="orbit-ring ring-one" /><div className="orbit-ring ring-two" /><button className="orbit-core currency-toggle" onClick={onToggleCurrency} aria-label={currency === "SYP" ? "تبديل إلى الدولار" : "تبديل إلى الليرة السورية"}><CircleDollarSign size={29} /><span>{currency === "SYP" ? "ل.س" : "$"}</span></button></div>
      <div className="summary-breakdown"><div><span><i className="dot credit-dot" /> له</span><strong>{formatAmount(totals[currency].credit, currency)}</strong></div><div><span><i className="dot debit-dot" /> عليه</span><strong>{formatAmount(totals[currency].debit, currency)}</strong></div></div>
      <div className="currency-switch" role="group" aria-label="العملة"><button className={currency === "SYP" ? "active" : ""} onClick={() => currency !== "SYP" && onToggleCurrency()}>ليرة سورية <b>SYP</b></button><button className={currency === "USD" ? "active" : ""} onClick={() => currency !== "USD" && onToggleCurrency()}>دولار <b>USD</b></button></div>
    </motion.div>

    <motion.div className="stats-grid" initial={reduceMotion ? false : "hidden"} animate={reduceMotion ? undefined : "show"} variants={{ hidden: {}, show: { transition: { staggerChildren: 0.075, delayChildren: 0.08 } } }}>
      <StatCard icon={WalletCards} label="عدد الحسابات" value={String(accounts.length).padStart(2, "0")} note="إجمالي الحسابات" tone="blue" />
      <StatCard icon={ArrowDownLeft} label={"إجمالي له · " + currency} value={formatAmount(totals[currency].credit, currency)} note="المبالغ المستحقة للزبائن" tone="mint" />
      <StatCard icon={ArrowUpRight} label={"إجمالي عليه · " + currency} value={formatAmount(totals[currency].debit, currency)} note="المبالغ المستحقة على الزبائن" tone="amber" />
      <StatCard icon={Activity} label="عدد الحركات" value={String(paymentCount)} note="كل الدفعات المسجّلة" tone="violet" />
    </motion.div>

    <motion.section className="surface-card dashboard-trend-card" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.32, delay: reduceMotion ? 0 : 0.12 }}>
      <div className="section-head"><div><h2>الحركة المالية خلال آخر 7 أيام</h2><p>صافي الدفعات اليومية بعملة {currency}، دون خلط العملات.</p></div><div className="dashboard-trend-total"><span>الصافي خلال الفترة</span><strong className={sevenDayNet >= 0 ? "positive" : "negative"}>{sevenDayNet > 0 ? "+" : sevenDayNet < 0 ? "−" : ""}{formatAmount(Math.abs(sevenDayNet), currency)}</strong></div></div>
      {currencyPaymentCount ? <div className="dashboard-trend-chart">
        <svg viewBox="0 0 700 132" role="img" aria-label="مخطط صافي الحركة المالية اليومية خلال آخر سبعة أيام" preserveAspectRatio="none">
          <defs><linearGradient id="dashboard-trend-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--theme-accent)" stopOpacity=".22" /><stop offset="100%" stopColor="var(--theme-accent)" stopOpacity="0" /></linearGradient></defs>
          <path d="M 28 116 H 670 M 28 76 H 670 M 28 36 H 670" fill="none" stroke="var(--theme-border)" strokeDasharray="4 7" strokeWidth="1" />
          <path d={trendArea} fill="url(#dashboard-trend-fill)" />
          <path d={trendLine} fill="none" stroke="var(--theme-accent)" strokeWidth="3" strokeLinecap="round" />
          {trendPoints.map((point) => <circle key={point.x} cx={point.x} cy={point.y} r="4" fill="var(--theme-surface)" stroke="var(--theme-accent)" strokeWidth="2" />)}
        </svg>
        <div className="dashboard-trend-days">{trendDays.map((day) => <span key={day.key}>{day.label}</span>)}</div>
      </div> : <div className="dashboard-trend-empty"><Activity size={20} /><span>سيظهر المخطط بعد تسجيل أول دفعة.</span></div>}
    </motion.section>

    <motion.div className="dashboard-columns" initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.34, delay: reduceMotion ? 0 : 0.18 }}>
      <section className="surface-card recent-card"><div className="section-head"><div><h2>آخر الحركات</h2><p>أحدث الدفعات المسجّلة في جميع الحسابات</p></div><button className="text-btn" onClick={onGoAccounts}>عرض الحسابات <ArrowLeft size={15} /></button></div>{recentPayments.length ? <div className="payment-list">{recentPayments.map((payment) => <PaymentRow key={payment.id} payment={payment} accountName={payment.accountName} compact />)}</div> : <EmptyState text="لسا ما في حركات" />}</section>
      <section className="surface-card accounts-mini"><div className="section-head"><div><h2>الحسابات النشطة</h2><p>وصول سريع إلى حساباتك</p></div><button className="round-icon-btn" onClick={onGoAccounts} aria-label="عرض كل الحسابات"><ArrowLeft size={16} /></button></div><div className="mini-accounts">{accounts.slice(0, 4).map((account) => <button key={account.id} className="mini-account" onClick={() => onOpenAccount(account.id)}><div className={`account-avatar ${account.accent}`}>{account.name.slice(0, 1)}</div><div><strong>{account.name}</strong><span>{account.owner || "بدون اسم صاحب الحساب"}</span></div><div className="mini-balance">{account.payments.length}<small>حركة</small></div></button>)}{accounts.length > 4 && <button className="dashboard-more-accounts" onClick={onGoAccounts}>عرض {accounts.length - 4} حسابات إضافية <ArrowLeft size={14} /></button>}{!accounts.length && <EmptyState text="أضف أول حساب للبدء" />}</div></section>
    </motion.div>
  </div>;
}

function AccountsView({ accounts, searchTerm, setSearchTerm, onOpenAccount, onAddAccount }: { accounts: Account[]; searchTerm: string; setSearchTerm: (value: string) => void; onOpenAccount: (id: number) => void; onAddAccount: () => void }) {
  const reduceMotion = useReducedMotion();
  const [sortMode, setSortMode] = useState<"recent" | "name">("recent");
  const sortedAccounts = [...accounts].sort((a, b) => {
    if (sortMode === "name") return a.name.localeCompare(b.name, "ar");
    const aDate = a.payments.reduce((latest, payment) => payment.date > latest ? payment.date : latest, "");
    const bDate = b.payments.reduce((latest, payment) => payment.date > latest ? payment.date : latest, "");
    if (aDate !== bDate) return bDate.localeCompare(aDate);
    return b.id - a.id;
  });
  return <div className="page-enter"><div className="page-heading"><div><div className="eyebrow">دفتر الحسابات</div><h1>الحسابات <span className="heading-count">{accounts.length}</span></h1><p>كل زبون إلو حسابه، وكل حركة إلها مكانها.</p></div><button className="primary-btn" onClick={onAddAccount}><Plus size={18} /> حساب جديد</button></div><div className="toolbar"><div className="search-box"><Search size={18} /><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="دوّر على حساب أو اسم..." /></div><button className="filter-btn" onClick={() => setSortMode((current) => current === "recent" ? "name" : "recent")} aria-label={sortMode === "recent" ? "ترتيب حسب الاسم" : "ترتيب حسب الأحدث"}><BarChart3 size={16} /> ترتيب: {sortMode === "recent" ? "الأحدث" : "الاسم"} <ChevronDown size={15} /></button></div>{accounts.length ? <motion.div className="account-grid" initial={reduceMotion ? false : "hidden"} animate={reduceMotion ? undefined : "show"} variants={{ hidden: {}, show: { transition: { staggerChildren: 0.045 } } }}>{sortedAccounts.map((account) => <motion.button key={account.id} className="account-card" onClick={() => onOpenAccount(account.id)} variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }} whileHover={reduceMotion ? undefined : { y: -5, scale: 1.012 }} whileTap={reduceMotion ? undefined : { scale: 0.99 }} transition={{ duration: reduceMotion ? 0 : 0.24, ease: "easeOut" }}><div className="account-card-top"><div className={`account-avatar large-avatar ${account.accent}`}>{account.name.slice(0, 1)}</div><MoreHorizontal size={18} className="muted-icon" /></div><div className="account-card-copy"><h3>{account.name}</h3><p><UserRound size={14} /> {account.owner}</p></div><div className="account-card-footer"><div><span>عدد الحركات</span><strong>{account.payments.length}</strong></div><div className="card-arrow"><ArrowLeft size={17} /></div></div></motion.button>)}</motion.div> : <div className="surface-card empty-search"><div className="empty-search-icon"><Search size={25} /></div><span className="empty-search-kicker">دفتر الحسابات جاهز</span><h3>{searchTerm ? "ما لقينا حساب مطابق" : "ابدأ بأول حساب"}</h3><p>{searchTerm ? "جرّب اسم تاني أو امسح البحث." : "أضف زبون أو جهة جديدة، وبعدها سجّل أول حركة مالية."}</p>{!searchTerm && <button className="primary-btn empty-search-action" onClick={onAddAccount}><Plus size={17} /> إضافة أول حساب</button>}</div>}</div>;
}

function AccountDetail({ account, onBack, onEditAccount, onDeleteAccount, onAddPayment, onEditPayment, onDeletePayment, onExportPdf, onExportPng }: { account: Account; onBack: () => void; onEditAccount: () => void; onDeleteAccount: () => void; onAddPayment: () => void; onEditPayment: (payment: Payment) => void; onDeletePayment: (id: number) => void; onExportPdf: () => void; onExportPng: () => void }) {
  const currencies: Currency[] = ["SYP", "USD"];
  const [paymentQuery, setPaymentQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<"all" | PaymentType>("all");
  const filteredPayments = account.payments.filter((payment) => {
    const matchesQuery = `${payment.name} ${payment.amount} ${payment.currency}`.toLowerCase().includes(paymentQuery.toLowerCase());
    return matchesQuery && (paymentFilter === "all" || payment.type === paymentFilter);
  });
  return <div className="page-enter"><button className="back-btn" onClick={onBack}><ArrowRightIcon /> رجعة للحسابات</button><div className="detail-heading"><div className="detail-title"><div className={`account-avatar large-avatar ${account.accent}`}>{account.name.slice(0, 1)}</div><div><div className="eyebrow">حساب زبون</div><h1>{account.name}</h1><p><UserRound size={14} /> {account.owner}</p></div></div><div className="detail-actions"><button className="secondary-btn" onClick={onEditAccount}><Pencil size={15} /> تعديل الحساب</button><button className="secondary-btn" onClick={onExportPdf}><FileText size={15} /> تصدير PDF</button><button className="secondary-btn" onClick={onExportPng}><Download size={15} /> تصدير PNG</button><button className="danger-btn" onClick={onDeleteAccount}><Trash2 size={15} /> حذف الحساب</button><button className="primary-btn" onClick={onAddPayment}><Plus size={18} /> إضافة دفعة</button></div></div><div className="currency-summary-grid">{currencies.map((currency) => { const payments = account.payments.filter((payment) => payment.currency === currency); const credit = payments.filter((payment) => payment.type === "credit").reduce((sum, payment) => sum + payment.amount, 0); const debit = payments.filter((payment) => payment.type === "debit").reduce((sum, payment) => sum + payment.amount, 0); return <div className={`currency-card ${currency === "USD" ? "usd-card" : ""}`} key={currency}><div className="currency-card-head"><span className="currency-badge">{currency === "SYP" ? "ل.س" : "$"}</span><span>{currency === "SYP" ? "الليرة السورية" : "الدولار الأميركي"}</span></div><div className="currency-balance">{formatAmount(credit - debit, currency)}</div><div className="currency-lines"><span><i className="dot credit-dot" /> له <strong>{formatAmount(credit, currency)}</strong></span><span><i className="dot debit-dot" /> عليه <strong>{formatAmount(debit, currency)}</strong></span></div></div>; })}</div><section className="surface-card detail-payments"><div className="section-head"><div><h2>سجل الدفعات</h2><p>{filteredPayments.length} من {account.payments.length} حركات</p></div><span className="payment-count">{paymentFilter === "all" ? "كل الحركات" : paymentFilter === "credit" ? "له" : "عليه"}</span></div><div className="payment-toolbar"><div className="payment-search"><Search size={15} /><input value={paymentQuery} onChange={(event) => setPaymentQuery(event.target.value)} placeholder="دوّر باسم الدفعة..." /></div><div className="payment-filters"><button className={paymentFilter === "all" ? "active" : ""} onClick={() => setPaymentFilter("all")}>الكل</button><button className={paymentFilter === "credit" ? "active credit" : ""} onClick={() => setPaymentFilter("credit")}>له</button><button className={paymentFilter === "debit" ? "active debit" : ""} onClick={() => setPaymentFilter("debit")}>عليه</button></div></div>{filteredPayments.length ? <div className="payment-list full-list">{filteredPayments.map((payment) => <PaymentRow key={payment.id} payment={payment} onEdit={() => onEditPayment(payment)} onDelete={() => onDeletePayment(payment.id)} />)}</div> : <EmptyState text={account.payments.length ? "ما في حركات مطابقة" : "ما في دفعات بهالحساب لسا"} />}</section></div>;
}

function StatCard({ icon: Icon, label, value, note, tone }: { icon: LucideIcon; label: string; value: string; note: string; tone: string }) {
  const reduceMotion = useReducedMotion();
  return <motion.div className="stat-card" variants={{ hidden: { opacity: 0, y: 16, scale: 0.98 }, show: { opacity: 1, y: 0, scale: 1 } }} whileHover={reduceMotion ? undefined : { y: -4, scale: 1.015 }} transition={{ duration: 0.32, ease: "easeOut" }}><div className={`stat-icon ${tone}`}><Icon size={19} /></div><span>{label}</span><strong>{value}</strong><small>{note}</small></motion.div>;
}

function ExportCard({ icon: Icon, title, description, action, tone, onClick }: { icon: LucideIcon; title: string; description: string; action: string; tone: string; onClick: () => void }) {
  return <button className="export-card" onClick={onClick}><div className={`export-icon ${tone}`}><Icon size={21} /></div><div className="export-copy"><h3>{title}</h3><p>{description}</p></div><span className="export-action">{action} <Download size={15} /></span></button>;
}

function PaymentRow({ payment, accountName, compact, onEdit, onDelete }: { payment: Payment; accountName?: string; compact?: boolean; onEdit?: () => void; onDelete?: () => void }) {
  return <div className="payment-row"><div className={`payment-type ${payment.type}`} >{payment.type === "credit" ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}</div><div className="payment-copy"><strong>{payment.name}</strong><span>{accountName ?? formatDate(payment.date)}{accountName && <> <i>•</i> {formatDate(payment.date)}</>}</span></div><div className={`payment-amount ${payment.type}`}>{payment.type === "credit" ? "+" : "−"}{formatAmount(payment.amount, payment.currency)}</div>{!compact && <><button className="delete-btn" onClick={onEdit} aria-label="تعديل الدفعة"><Pencil size={15} /></button><button className="delete-btn" onClick={onDelete} aria-label="حذف الدفعة"><Trash2 size={16} /></button></>}</div>;
}

function EmptyState({ text }: { text: string }) { return <div className="empty-state"><Sparkles size={20} /><span>{text}</span><small>لما تضيف حركة، رح تظهر هون</small></div>; }
function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) { return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="modal-card"><div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="إغلاق"><X size={19} /></button></div>{children}</section></div>; }
function ArrowRightIcon() { return <ArrowLeft size={16} />; }


function SettingsView({ theme, setTheme, onOpenWorkspaceManager, workspaceName, workspaceId, workspaceRole, email, syncState, unreadNotifications, sharedInvoiceLogo, onSaveSharedInvoiceLogo, logoCircleColor, onSaveLogoCircleColor, onMarkNotificationsRead, onBackup, onExportFile, onCopyWorkspace, onLogout, userId }: { userId?: string | null; theme: "light" | "dark" | "gold" | "red" | "yellow-black"; setTheme: (theme: "light" | "dark" | "gold" | "red" | "yellow-black", from?: HTMLElement) => void; onOpenWorkspaceManager: () => void; workspaceName?: string | null; workspaceId?: string | null; workspaceRole?: "owner" | "member"; email?: string | null; syncState: string; unreadNotifications: number; sharedInvoiceLogo: string; onSaveSharedInvoiceLogo: (logo: string) => Promise<void>; logoCircleColor: string; onSaveLogoCircleColor: (color: string) => Promise<void>; onMarkNotificationsRead: () => void; onBackup: () => void; onExportFile: () => void; onCopyWorkspace: () => void; onLogout: () => void }) {
  const dark = theme === "dark"; const gold = theme === "gold"; const red = theme === "red"; const yellowBlack = theme === "yellow-black"; const connected = syncState === "synced";
  const [activeSettingsTab, setActiveSettingsTab] = useState<"appearance" | "data" | "workspace" | "account" | "security" | "storage">("appearance");
  const [draftLogoCircleColor, setDraftLogoCircleColor] = useState(logoCircleColor);
  const [savingLogoCircleColor, setSavingLogoCircleColor] = useState(false);
  const [telegramConnection, setTelegramConnection] = useState<{ telegram_username?: string | null; connected_at?: string | null } | null>(null);
  const [telegramStatusLoading, setTelegramStatusLoading] = useState(false);
  useEffect(() => {
    let active = true;
    if (!userId) { setTelegramConnection(null); return () => { active = false; }; }
    setTelegramStatusLoading(true);
    void neonClient.from("telegram_storage_connections")
      .select("telegram_username,connected_at")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.warn("[AleppoCenterCash] Telegram connection status unavailable", error);
          setTelegramConnection(null);
        } else {
          setTelegramConnection(data as { telegram_username?: string | null; connected_at?: string | null } | null);
        }
      })
      .finally(() => { if (active) setTelegramStatusLoading(false); });
    return () => { active = false; };
  }, [userId]);
  useEffect(() => setDraftLogoCircleColor(logoCircleColor), [logoCircleColor]);
  const saveDraftLogoCircleColor = async () => {
    if (draftLogoCircleColor === logoCircleColor || savingLogoCircleColor) return;
    setSavingLogoCircleColor(true);
    try { await onSaveLogoCircleColor(draftLogoCircleColor); }
    catch { /* The save handler shows the error toast. */ }
    finally { setSavingLogoCircleColor(false); }
  };
  const roleLabel = workspaceRole === "owner" ? "مالك" : workspaceRole === "member" ? "عضو" : "—";
  return <div className="page-enter settings-page"><div className="page-heading"><div><div className="eyebrow">تفضيلات التطبيق</div><h1>الإعدادات</h1><p>اختر قسماً واحداً بالأعلى لعرض إعداداته فقط.</p></div></div><nav className="settings-quick-nav" aria-label="أقسام الإعدادات" role="tablist"><button type="button" role="tab" aria-selected={activeSettingsTab === "appearance"} className={activeSettingsTab === "appearance" ? "active" : ""} onClick={() => setActiveSettingsTab("appearance")}><Sun size={16} /> المظهر والفاتورة</button><button type="button" role="tab" aria-selected={activeSettingsTab === "data"} className={activeSettingsTab === "data" ? "active" : ""} onClick={() => setActiveSettingsTab("data")}><ShieldCheck size={16} /> البيانات والنسخ</button><button type="button" role="tab" aria-selected={activeSettingsTab === "workspace"} className={activeSettingsTab === "workspace" ? "active" : ""} onClick={() => setActiveSettingsTab("workspace")}><Building2 size={16} /> مساحة العمل</button><button type="button" role="tab" aria-selected={activeSettingsTab === "account"} className={activeSettingsTab === "account" ? "active" : ""} onClick={() => setActiveSettingsTab("account")}><UserRound size={16} /> الحساب</button><button type="button" role="tab" aria-selected={activeSettingsTab === "security"} className={activeSettingsTab === "security" ? "active" : ""} onClick={() => setActiveSettingsTab("security")}><LockKeyhole size={16} /> قفل مساحة العمل</button><button type="button" role="tab" aria-selected={activeSettingsTab === "storage"} className={activeSettingsTab === "storage" ? "active" : ""} onClick={() => setActiveSettingsTab("storage")}><Send size={16} /> التخزين الشخصي</button></nav><div className="settings-grid">
    <section id="settings-appearance" className={"surface-card settings-section " + (activeSettingsTab === "appearance" ? "" : "settings-tab-hidden")}><div className="settings-section-head"><div><h2>مظهر التطبيق</h2><p>هذه الخيارات تغيّر واجهة التطبيق فقط. تصميم الفاتورة تختاره بشكل مستقل داخل صانع الفواتير.</p></div><div className="settings-section-icon">{yellowBlack ? <Sparkles size={18} /> : red ? <Heart size={18} /> : gold ? <Sparkles size={18} /> : dark ? <Moon size={18} /> : <Sun size={18} />}</div></div><div className="settings-theme-options"><button className={"settings-theme-option " + (theme === "light" ? "active" : "")} onClick={(event) => setTheme("light", event.currentTarget)}><span className="settings-theme-swatch" style={{ background: "linear-gradient(135deg,#ffffff 50%,#dce9e5 50%)" }} /><Sun size={16} /><strong>فاتح</strong></button><button className={"settings-theme-option " + (theme === "dark" ? "active" : "")} onClick={(event) => setTheme("dark", event.currentTarget)}><span className="settings-theme-swatch" style={{ background: "linear-gradient(135deg,#111e21 50%,#304448 50%)" }} /><Moon size={16} /><strong>داكن</strong></button><button className={"settings-theme-option gold-option " + (gold ? "active" : "")} onClick={(event) => setTheme("gold", event.currentTarget)}><span className="settings-theme-swatch" style={{ background: "linear-gradient(135deg,#fbf3d9 50%,#b8891f 50%)" }} /><Sparkles size={16} /><strong>ذهبي</strong></button><button className={"settings-theme-option red-option " + (red ? "active" : "")} onClick={(event) => setTheme("red", event.currentTarget)}><span className="settings-theme-swatch" style={{ background: "linear-gradient(135deg,#292326 50%,#d92e40 50%)" }} /><Heart size={16} /><strong>أحمر وفحمي</strong></button><button className={"settings-theme-option yellow-black-option " + (yellowBlack ? "active" : "")} onClick={(event) => setTheme("yellow-black", event.currentTarget)}><span className="settings-theme-swatch" style={{ background: "linear-gradient(135deg,#151515 50%,#f2c300 50%)" }} /><Sparkles size={16} /><strong>Yellow &amp; Black</strong></button></div></section>
    <section id="settings-branding" className={"surface-card settings-section " + (activeSettingsTab === "appearance" ? "" : "settings-tab-hidden")}><div className="settings-section-head"><div><h2>شعار الفواتير</h2><p>الشعار المحفوظ هنا يظهر تلقائياً في صانع الفواتير على كل أجهزتك وأجهزة أعضاء المساحة.</p></div><div className="settings-section-icon"><ImageIcon size={18} /></div></div><div className="settings-branding-row"><div className="settings-logo-preview">{sharedInvoiceLogo ? <img src={sharedInvoiceLogo} alt="شعار الفواتير" /> : <ImageIcon size={24} />}</div><div className="settings-row-copy"><strong>{sharedInvoiceLogo ? "الشعار المحفوظ على الخادم" : "لم يتم اختيار شعار بعد"}</strong><span>يمكن للمالك أو العضو تغييره وسيظهر التغيير على الأجهزة الأخرى.</span></div><label className="primary-btn"><Upload size={16} /> {sharedInvoiceLogo ? "تغيير الشعار" : "اختيار الشعار"}<input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => { const file=e.target.files?.[0]; e.target.value=""; if(!file)return; if(file.size>2*1024*1024){toast.error("حجم الشعار يجب ألا يتجاوز 2MB");return;} const reader=new FileReader(); reader.onload=async()=>{try{const source=String(reader.result);const image=new Image();image.onload=async()=>{const size=200;const canvas=document.createElement("canvas");canvas.width=size;canvas.height=size;const ctx=canvas.getContext("2d");if(!ctx){toast.error("تعذر تجهيز الشعار");return;}ctx.clearRect(0,0,size,size);const sourceWidth=image.naturalWidth;const sourceHeight=image.naturalHeight;const maxSize=Math.max(sourceWidth,sourceHeight);const previewScale=Math.min(1,1200/maxSize);const scanWidth=Math.max(1,Math.round(sourceWidth*previewScale));const scanHeight=Math.max(1,Math.round(sourceHeight*previewScale));const scanCanvas=document.createElement("canvas");scanCanvas.width=scanWidth;scanCanvas.height=scanHeight;const scanCtx=scanCanvas.getContext("2d");if(!scanCtx){toast.error("تعذر تحليل الشعار");return;}scanCtx.clearRect(0,0,scanWidth,scanHeight);scanCtx.drawImage(image,0,0,scanWidth,scanHeight);const pixels=scanCtx.getImageData(0,0,scanWidth,scanHeight).data;let minX=scanWidth,minY=scanHeight,maxX=-1,maxY=-1;for(let y=0;y<scanHeight;y+=1){for(let x=0;x<scanWidth;x+=1){const alpha=pixels[(y*scanWidth+x)*4+3];if(alpha>12){if(x<minX)minX=x;if(y<minY)minY=y;if(x>maxX)maxX=x;if(y>maxY)maxY=y;}}}const hasTransparentBackground=maxX>=0&&maxY>=0;const cropX=hasTransparentBackground?Math.floor(minX/previewScale):0;const cropY=hasTransparentBackground?Math.floor(minY/previewScale):0;const cropRight=hasTransparentBackground?Math.ceil((maxX+1)/previewScale):sourceWidth;const cropBottom=hasTransparentBackground?Math.ceil((maxY+1)/previewScale):sourceHeight;const cropWidth=Math.max(1,cropRight-cropX);const cropHeight=Math.max(1,cropBottom-cropY);const scale=Math.min((size-12)/cropWidth,(size-12)/cropHeight);const w=cropWidth*scale;const h=cropHeight*scale;ctx.drawImage(image,cropX,cropY,cropWidth,cropHeight,(size-w)/2,(size-h)/2,w,h);await onSaveSharedInvoiceLogo(canvas.toDataURL("image/png"));toast.success("تم ضبط الشعار تلقائياً على الحجم المناسب 200×200px");};image.onerror=()=>toast.error("تعذر قراءة الشعار");image.src=source;}catch{toast.error("تعذر تجهيز الشعار");}}; reader.readAsDataURL(file); }} /></label>{sharedInvoiceLogo && <button className="secondary-btn" onClick={() => void onSaveSharedInvoiceLogo("")}>إزالة الشعار</button>}</div></section><section id="settings-circle" className={"surface-card settings-section " + (activeSettingsTab === "appearance" ? "" : "settings-tab-hidden")}><div className="settings-section-head"><div><h2>خلفية دائرة شعار الفاتورة</h2><p>هذا اللون يظهر خلف الشعار داخل معاينة الفاتورة وملف PDF النهائي، ولا يغيّر شعار التطبيق. يُحفظ في Neon ويتزامن بين أجهزة مساحة العمل.</p></div><div className="settings-section-icon"><ImageIcon size={18} /></div></div><div className="settings-branding-row"><div className="settings-logo-preview" style={{ width: 64, height: 64, borderRadius: "50%", overflow: "hidden", backgroundColor: logoCircleColor, color: "#ffffff", display: "grid", placeItems: "center" }}>{sharedInvoiceLogo ? <img src={sharedInvoiceLogo} alt="معاينة خلفية شعار الفاتورة" /> : <Landmark size={28} />}</div><div className="settings-row-copy"><strong>{logoCircleColor.toUpperCase()}</strong><span>معاينة خلفية الشعار المستخدم في الفواتير.</span></div><label className="settings-color-picker"><input type="color" aria-label="لون خلفية دائرة الشعار" value={draftLogoCircleColor} onChange={(event) => setDraftLogoCircleColor(event.target.value)} /><span>اختيار اللون</span></label><button className="primary-btn settings-save-color" onClick={() => void saveDraftLogoCircleColor()} disabled={savingLogoCircleColor || draftLogoCircleColor === logoCircleColor}>{savingLogoCircleColor ? "جارٍ الحفظ…" : draftLogoCircleColor === logoCircleColor ? "تم الحفظ" : "حفظ اللون"}</button></div></section><section id="settings-backup" className={"surface-card settings-section " + (activeSettingsTab === "data" ? "" : "settings-tab-hidden")}><div className="settings-section-head"><div><h2>النسخ والاستعادة</h2><p>إدارة النسخ السحابية وملفات الاستعادة المشفرة.</p></div><div className="settings-section-icon"><ShieldCheck size={18} /></div></div><button className="settings-row settings-action" onClick={onBackup}><div className="settings-row-icon"><ShieldCheck size={18} /></div><div className="settings-row-copy"><strong>النسخ والاستعادة</strong><span>نسخة سحابية، ملف JSON مشفر وكلمة مرور الاستعادة</span></div><ArrowLeft size={17} /></button><button className="settings-row settings-action" onClick={onExportFile} style={{marginTop:8}}><div className="settings-row-icon"><Download size={18} /></div><div className="settings-row-copy"><strong>تصدير ملف استعادة</strong><span>تنزيل نسخة JSON مشفرة للاحتفاظ بها خارج التطبيق</span></div><ArrowLeft size={17} /></button></section>
    <section id="settings-notifications" className={"surface-card settings-section " + (activeSettingsTab === "data" ? "" : "settings-tab-hidden")}><div className="settings-section-head"><div><h2>الإشعارات</h2><p>متابعة آخر الإضافات والتعديلات والمزامنة.</p></div><div className="settings-section-icon"><Bell size={18} /></div></div><button className="settings-row settings-action" onClick={onMarkNotificationsRead} disabled={unreadNotifications === 0}><div className="settings-row-icon"><Bell size={18} /></div><div className="settings-row-copy"><strong>الإشعارات غير المقروءة</strong><span>{unreadNotifications ? (unreadNotifications + " إشعار يحتاج مراجعة") : "لا توجد إشعارات غير مقروءة"}</span></div><span className="settings-badge">{unreadNotifications}</span></button></section>
    <section id="settings-workspace" className={"surface-card settings-section " + (activeSettingsTab === "workspace" ? "" : "settings-tab-hidden")}><div className="settings-section-head"><div><h2>مساحة العمل والاتصال</h2><p>معلومات المساحة والحالة الحالية.</p></div><div className="settings-section-icon"><Landmark size={18} /></div></div><div className="settings-info-list"><div className="settings-info"><span>المساحة</span><strong>{workspaceName ?? "—"}</strong></div><div className="settings-info"><span>الدور</span><strong>{roleLabel}</strong></div><div className="settings-info"><span>البريد</span><strong dir="ltr">{email ?? "—"}</strong></div><div className="settings-info"><span>Neon</span><strong className={connected ? "settings-ok" : "settings-muted"}>{connected ? "متصل" : syncState === "syncing" ? "جارٍ الاتصال" : syncState === "conflict" ? "تعارض" : "غير متصل"}</strong></div><button className="settings-copy" onClick={onCopyWorkspace} disabled={!workspaceId}><Copy size={15} /> نسخ Workspace ID</button><button className="settings-copy settings-workspace-manager-button" onClick={onOpenWorkspaceManager}><Building2 size={15} /> إدارة مساحات العمل</button></div></section>
    <section id="settings-security" className={"surface-card settings-section settings-security-section " + (activeSettingsTab === "security" ? "" : "settings-tab-hidden")}><div className="settings-section-head"><div><h2>قفل مساحة العمل للجميع</h2><p>غيّر طريقة دخول المساحة من مكان واحد، وسيستخدم الإعداد الجديد جميع الأعضاء.</p></div><div className="settings-section-icon"><LockKeyhole size={18} /></div></div><WorkspaceAccessSettings workspaceId={workspaceId} workspaceRole={workspaceRole} /></section>
    <section id="settings-personal-storage" className={"surface-card settings-section " + (activeSettingsTab === "storage" ? "" : "settings-tab-hidden")}><div className="settings-section-head"><div><h2>التخزين الشخصي</h2><p>اربط حساب Telegram الشخصي الخاص بك ليُستخدم كمخزن لصور الأوراق النقدية التي ترفعها من التطبيق.</p></div><div className="settings-section-icon"><Send size={18} /></div></div><div className="settings-info-list"><div className="settings-info"><span>الخدمة</span><strong>Telegram — حساب المستخدم الشخصي</strong></div><div className="settings-info"><span>حالة الربط</span><strong className={telegramConnection ? "settings-ok" : "settings-muted"}>{telegramStatusLoading ? "جارٍ التحقق…" : telegramConnection ? "متصل" : "غير متصل"}</strong>{telegramConnection?.telegram_username && <div className="settings-info"><span>حساب Telegram</span><strong dir="ltr">@{telegramConnection.telegram_username}</strong></div>}</div><p className="settings-muted" style={{margin:"8px 0 12px",lineHeight:1.8}}>لن نستخدم بوتاً أو حساب Telegram خاصاً بالشركة. سيُربط حسابك أنت مرة واحدة، وستُحفظ الصور في مساحة Telegram التابعة لك، بينما يحتفظ Neon ببيانات السجلات ومراجع الصور فقط.</p><button className="settings-copy" type="button" disabled title="يتطلب إعداد خادم Telegram الآمن"> <Send size={15} /> ربط حساب Telegram</button><small className="settings-muted" style={{display:"block",marginTop:10,lineHeight:1.7}}>الربط غير متاح بعد: يلزم إعداد تكامل MTProto على الخادم مع مفاتيح Telegram API وتخزين جلسة مشفّرة. لن نطلب رمز الدخول أو كلمة مرور Telegram داخل المتصفح.</small></div></section>
    <section id="settings-redro-promo" className="surface-card settings-section"><div className="settings-section-head"><div><h2>جرّب تطبيقاً آخر من Redro</h2><p>نظّم مهامك ومشاريعك اليومية مع Redro To-Do، تطبيق خفيف للجوال والكمبيوتر يعمل دون حساب ويحفظ مهامك على جهازك.</p></div><div className="settings-section-icon"><Sparkles size={18} /></div></div><a href="https://mhamedshasho.github.io/redro-to-list/" target="_blank" rel="noopener noreferrer" className="settings-row settings-action" style={{textDecoration:"none"}}><div className="settings-row-icon"><CheckSquare size={18} /></div><div className="settings-row-copy"><strong>تجربة Redro To-Do</strong><span>افتح قائمة المهام في نافذة جديدة</span></div><ArrowLeft size={17} /></a></section>
    <section id="settings-app" className={"surface-card settings-section " + (activeSettingsTab === "account" ? "" : "settings-tab-hidden")}><div className="settings-section-head"><div><h2>معلومات التطبيق</h2><p>معلومات سريعة عن النسخة الحالية.</p></div><div className="settings-section-icon"><GitBranch size={18} /></div></div><div className="settings-info-list"><div className="settings-info"><span>التطبيق</span><strong>Aleppo Center Cash</strong><small>A Redro Product</small></div><div className="settings-info"><span>المنصة</span><strong>Web / PWA</strong></div><div className="settings-info"><span>البيانات</span><strong>Neon Cloud</strong></div><div className="settings-info"><span>المزامنة</span><strong className={connected ? "settings-ok" : "settings-muted"}>{connected ? "مفعّلة" : "تحتاج اتصال"}</strong></div></div></section>
    <section id="settings-session" className={"surface-card settings-section settings-danger-section " + (activeSettingsTab === "account" ? "" : "settings-tab-hidden")}><div className="settings-section-head"><div><h2>الجلسة</h2><p>إنهاء جلسة الدخول الحالية.</p></div><div className="settings-section-icon"><LogOut size={18} /></div></div><button className="settings-row settings-danger-action" onClick={onLogout}><div className="settings-row-icon"><LogOut size={18} /></div><div className="settings-row-copy"><strong>تسجيل الخروج</strong><span>ستحتاج إلى تسجيل الدخول مجدداً للوصول إلى المساحة.</span></div><ArrowLeft size={17} /></button></section>
  </div></div>;
}