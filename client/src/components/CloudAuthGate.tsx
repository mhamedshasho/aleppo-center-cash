import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Building2, Clock3, Eye, EyeOff, KeyRound, Loader2, LogIn, RefreshCw, ShieldCheck, UserPlus } from "lucide-react";
import type { WorkspaceOption } from "@/components/WorkspaceManager";
import { PatternLockPad, type WorkspaceLockType } from "@/components/WorkspaceLockInput";
import { toast } from "sonner";
import Home from "@/pages/Home";
import AdminDashboard from "@/components/AdminDashboard";
import { isValidEmail, normalizeEmail } from "@/lib/validation";
import {
  getNeonSession,
  isNeonConfigured,
  signInWithPassword,
  signUpWithPassword,
  verifyNeonEmailOtp,
  resendNeonEmailVerification,
  onNeonAuthStateChange,
  signOutNeon,
  refreshNeonSession,
  neonClient,
} from "@/lib/neonClient";

type Mode = "login" | "signup";
type WorkspaceState = { id: string; name: string; slug: string; role: "owner" | "member" } | null;
type WorkspaceLockConfig = { configured: boolean; lock_type: WorkspaceLockType; updated_at?: string | null };
type AppAccess = { status: "pending" | "free" | "trial" | "paid" | "suspended" | "admin"; is_paid: boolean; free_slot: boolean; trial_started_at: string | null; trial_ends_at: string | null; is_admin: boolean; has_access: boolean };

function parseWorkspaceLockConfig(value: unknown): WorkspaceLockConfig {
  if (value && typeof value === "object") {
    const data = value as Partial<WorkspaceLockConfig>;
    if (data.configured === true && (data.lock_type === "password" || data.lock_type === "pin" || data.lock_type === "pattern")) {
      return { configured: true, lock_type: data.lock_type, updated_at: data.updated_at ?? null };
    }
  }
  return { configured: false, lock_type: "password" };
}

let signupCooldownUntilMemory = 0;

function getAuthErrorMessage(error: unknown, mode: Mode) {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const normalized = raw.toLowerCase();

  if (
    normalized.includes("email rate limit exceeded") ||
    normalized.includes("rate limit exceeded") ||
    normalized.includes("over_email_send_rate_limit")
  ) {
    return mode === "signup"
      ? "تم تجاوز حد إرسال رسائل البريد مؤقتاً. لا تعيد المحاولة الآن؛ انتظر قليلاً ثم جرّب مرة واحدة."
      : "تم تجاوز حد إرسال رسائل البريد مؤقتاً. انتظر قليلاً ثم جرّب مرة أخرى.";
  }

  if (normalized.includes("user already registered")) {
    return "هذا البريد مسجّل مسبقاً. جرّب تسجيل الدخول بدل إنشاء حساب جديد.";
  }

  if (normalized.includes("invalid login credentials")) {
    return "البريد أو كلمة المرور غير صحيحة.";
  }

  if (normalized.includes("email not confirmed")) {
    return "البريد غير مؤكّد بعد. أدخل رمز التحقق المرسل من Neon إلى بريدك الإلكتروني.";
  }

  if (normalized.includes("password should be at least")) {
    return "كلمة المرور قصيرة. استخدم ٨ محارف أو أكثر.";
  }

  return raw || (mode === "signup" ? "تعذر إنشاء الحساب حالياً." : "تعذر تسجيل الدخول حالياً.");
}

export default function CloudAuthGate() {
  const [session, setSession] = useState<Awaited<ReturnType<typeof getNeonSession>>>(null);
  const [appAccess, setAppAccess] = useState<AppAccess | null>(null);
  const [accessLoading, setAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState(false);
  const [accessRetry, setAccessRetry] = useState(0);
  const [workspace, setWorkspace] = useState<WorkspaceState>(null);
  const [availableWorkspaces, setAvailableWorkspaces] = useState<WorkspaceOption[]>([]);
  const [pendingWorkspace, setPendingWorkspace] = useState<WorkspaceState>(null);
  const [workspacePassword, setWorkspacePassword] = useState("");
  const [showWorkspacePassword, setShowWorkspacePassword] = useState(false);
  const [pendingLockConfig, setPendingLockConfig] = useState<WorkspaceLockConfig | null>(null);
  const [pendingLockConfigWorkspaceId, setPendingLockConfigWorkspaceId] = useState<string | null>(null);
  const [pendingLockLoading, setPendingLockLoading] = useState(false);
  const [pendingLockError, setPendingLockError] = useState(false);
  const [lockConfigRetry, setLockConfigRetry] = useState(0);
  const workspaceUnlockInProgressRef = useRef(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceLoadError, setWorkspaceLoadError] = useState(false);
  const [workspaceLoadRetry, setWorkspaceLoadRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [awaitingEmailVerification, setAwaitingEmailVerification] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("Aleppo Center Cash");
  const [workspaceId, setWorkspaceId] = useState("");
  const [busy, setBusy] = useState(false);
  const [signupCooldownUntil, setSignupCooldownUntil] = useState(0);
  const [location, setLocation] = useLocation();
  const routeSlug = location === "/" ? "" : decodeURIComponent(location.replace(/^\/+/, "").split("/")[0]).trim().toUpperCase();

  useEffect(() => {
    if (mode !== "signup") return;
    if (signupCooldownUntilMemory <= Date.now()) {
      setSignupCooldownUntil(0);
      return;
    }
    setSignupCooldownUntil(signupCooldownUntilMemory);
    const timer = window.setInterval(() => {
      if (signupCooldownUntilMemory <= Date.now()) {
        signupCooldownUntilMemory = 0;
        setSignupCooldownUntil(0);
        window.clearInterval(timer);
      } else {
        setSignupCooldownUntil(signupCooldownUntilMemory);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode]);

  useEffect(() => {
    let active = true;
    if (!neonClient) {
      setLoading(false);
      return;
    }
    void getNeonSession().then((current) => {
      if (active) {
        setSession(current);
        setLoading(false);
      }
    }).catch(() => {
      if (active) setLoading(false);
    });
    const { data } = onNeonAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !neonClient || awaitingEmailVerification) {
      setAppAccess(null); setAccessLoading(false); setAccessError(false); return;
    }
    let active = true;
    setAccessLoading(true); setAccessError(false);
    void Promise.resolve(neonClient.rpc("get_my_app_access")).then(({ data, error }) => {
      if (error) throw error;
      if (active) { setAppAccess(data as AppAccess); setAccessError(false); }
    }).catch((error) => {
      console.error("[AleppoCenterCash] app access check failed", error);
      if (active) { setAppAccess(null); setAccessError(true); }
    }).finally(() => { if (active) setAccessLoading(false); });
    return () => { active = false; };
  }, [session?.user.id, awaitingEmailVerification, accessRetry]);

  useEffect(() => {
    if (!session || !neonClient || awaitingEmailVerification || !appAccess?.has_access || routeSlug === "ADMIN") {
      setWorkspace(null);
      setWorkspaceLoading(false);
      return;
    }

    const client = neonClient;
    let active = true;
    if (routeSlug && workspaceUnlockInProgressRef.current) return;
    setWorkspace(null);
    setPendingWorkspace(null);
    setWorkspacePassword("");
    setShowWorkspacePassword(false);
    setAvailableWorkspaces([]);
    setWorkspaceLoading(true);
    setWorkspaceLoadError(false);

    const loadWorkspace = async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const { data: memberships, error: membershipsError } = await client
          .from("workspace_members")
          .select("workspace_id, role, joined_at")
          .eq("user_id", session.user.id)
          .eq("active", true)
          .order("joined_at", { ascending: true });

        if (!active) return;

        if (membershipsError) {
          if (attempt < 2) {
            await new Promise((resolve) => window.setTimeout(resolve, 400));
            continue;
          }
          setWorkspace(null);
          setAvailableWorkspaces([]);
          setWorkspaceLoading(false);
          setWorkspaceLoadError(true);
          toast.error("تعذر تحميل عضويات مساحات العمل من الخادم. لم نستخدم بيانات محلية قديمة.");
          return;
        }

        const workspaceIds = (memberships ?? []).map((row) => row.workspace_id);
        const { data: workspaceRows, error: workspacesError } = workspaceIds.length
          ? await client.from("workspaces").select("id, name, slug").in("id", workspaceIds)
          : { data: [], error: null };

        if (!active) return;

        if (workspacesError) {
          if (attempt < 2) {
            await new Promise((resolve) => window.setTimeout(resolve, 400));
            continue;
          }
          setWorkspace(null);
          setAvailableWorkspaces([]);
          setWorkspaceLoading(false);
          setWorkspaceLoadError(true);
          toast.error("تعذر تحميل بيانات مساحات العمل من الخادم.");
          return;
        }

        const workspacesById = new Map((workspaceRows ?? []).map((row) => [row.id, row]));
        const options = (memberships ?? []).flatMap((row) => {
          const workspaceRow = workspacesById.get(row.workspace_id);
          if (!workspaceRow?.slug) return [];
          return [{
            id: row.workspace_id,
            name: workspaceRow.name ?? "مركز حلب",
            slug: workspaceRow.slug,
            role: row.role,
          } as WorkspaceOption];
        });

        setAvailableWorkspaces(options);

        if (routeSlug) {
          const selected = options.find((item) => item.slug.toUpperCase() === routeSlug);
          if (!selected) {
            setWorkspace(null);
            setPendingWorkspace(null);
            setWorkspaceLoading(false);
            toast.error("رابط مساحة العمل قديم أو لا تملك صلاحية الدخول إليها. سنعيدك لمساحتك المتاحة.");
            setLocation("/");
            return;
          }

          setPendingWorkspace(selected);
          setWorkspaceLoading(false);
          return;
        }

        // Do not silently open the first workspace after sign-in.
        // Keep the user on the workspace chooser so they can create a fresh
        // workspace or explicitly choose one they already belong to.
        setWorkspace(null);
        setPendingWorkspace(null);
        setWorkspaceLoading(false);
        return;
      }

      if (active) {
        setWorkspace(null);
        setAvailableWorkspaces([]);
        setWorkspaceLoading(false);
        setWorkspaceLoadError(true);
        toast.error("تعذر التحقق من مساحات العمل. لم نفتح بيانات محلية قديمة.");
      }
    };

    void loadWorkspace();
    return () => {
      active = false;
    };
  }, [session?.user.id, routeSlug, awaitingEmailVerification, workspaceLoadRetry, appAccess?.has_access]);

  // Load the shared lock mode from Neon for the currently selected workspace.
  // Its secret hash never leaves the database; only the mode is returned here.
  useEffect(() => {
    if (!session || !neonClient || !pendingWorkspace) {
      setPendingLockConfig(null);
      setPendingLockConfigWorkspaceId(null);
      setPendingLockLoading(false);
      setPendingLockError(false);
      return;
    }

    let active = true;
    setPendingLockConfig(null);
    setPendingLockConfigWorkspaceId(null);
    setPendingLockLoading(true);
    setPendingLockError(false);
    setWorkspacePassword("");

    const loadLock = async () => {
      try {
        const { data, error } = await neonClient!.rpc("get_workspace_lock_config", {
          target_workspace: pendingWorkspace.id,
        });
        if (error) throw error;
        if (!active) return;
        const nextConfig = parseWorkspaceLockConfig(data);
        setPendingLockConfig(nextConfig);
        setPendingLockConfigWorkspaceId(pendingWorkspace.id);
        setPendingLockError(false);
        if (!nextConfig.configured) {
          setWorkspacePassword("");
          setWorkspace(pendingWorkspace);
          setPendingWorkspace(null);
        }
      } catch (error) {
        console.error("[AleppoCenterCash] workspace lock config load failed", error);
        if (!active) return;
        setPendingLockConfig(null);
        setPendingLockConfigWorkspaceId(null);
        setPendingLockError(true);
        toast.error("تعذر تحميل طريقة دخول مساحة العمل من الخادم. لن نتجاوز القفل.");
      } finally {
        if (active) setPendingLockLoading(false);
      }
    };

    void loadLock();
    return () => {
      active = false;
    };
  }, [session?.user.id, pendingWorkspace?.id, lockConfigRetry]);

  // When the owner changes the shared lock, return every currently open member
  // session to the workspace gate; removing the lock opens pending members directly.
  useEffect(() => {
    if (!session || !neonClient) return;
    const watchedWorkspace = workspace ?? pendingWorkspace;
    if (!watchedWorkspace) return;

    const workspaceId = watchedWorkspace.id;
    const channel = neonClient
      .channel("workspace-lock-enforcement-" + workspaceId)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "workspace_lock_modes",
        filter: "workspace_id=eq." + workspaceId,
      }, (payload) => {
        if (payload.eventType === "DELETE") {
          const deletedRow = payload.old as { workspace_id?: unknown } | null;
          if (deletedRow?.workspace_id !== workspaceId) return;
          setPendingLockConfig({ configured: false, lock_type: "password" });
          setPendingLockConfigWorkspaceId(workspaceId);
          setPendingLockError(false);
          setWorkspacePassword("");
          setShowWorkspacePassword(false);
          if (pendingWorkspace?.id === workspaceId) {
            workspaceUnlockInProgressRef.current = false;
            setWorkspace(pendingWorkspace);
            setPendingWorkspace(null);
            toast.info("أزال المالك قفل مساحة العمل. دخلت للمساحة بحساب عضويتك.");
          }
          return;
        }
        const nextRow = payload.new as { lock_type?: unknown; updated_at?: unknown } | null;
        if (!nextRow || (nextRow.lock_type !== "password" && nextRow.lock_type !== "pin" && nextRow.lock_type !== "pattern")) return;

        const nextConfig: WorkspaceLockConfig = {
          configured: true,
          lock_type: nextRow.lock_type,
          updated_at: typeof nextRow.updated_at === "string" ? nextRow.updated_at : null,
        };
        setPendingLockConfig(nextConfig);
        setPendingLockConfigWorkspaceId(workspaceId);
        setPendingLockError(false);
        setWorkspacePassword("");
        setShowWorkspacePassword(false);

        if (workspace?.id === workspaceId) {
          workspaceUnlockInProgressRef.current = false;
          setPendingWorkspace(workspace);
          setWorkspace(null);
          toast.info("تم تغيير قفل مساحة العمل. أدخل طريقة الدخول الجديدة للمتابعة.");
        }
      })
      .subscribe();

    return () => {
      void neonClient?.removeChannel(channel);
    };
  }, [session?.user.id, workspace?.id, pendingWorkspace?.id]);

  const submitAuth = async () => {
    const cleanEmail = normalizeEmail(email);

    if (mode === "signup" && signupCooldownUntil > Date.now()) {
      const seconds = Math.max(1, Math.ceil((signupCooldownUntil - Date.now()) / 1000));
      toast.info(`تم طلب رسالة تأكيد. انتظر ${seconds} ثانية فقط ولا تعيد الإرسال قبلها.`);
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      toast.error("اكتب بريد إلكتروني صحيح");
      return;
    }
    if (password.length < 8) {
      toast.error("كلمة المرور لازم تكون ٨ محارف أو أكتر");
      return;
    }
    setEmail(cleanEmail);
    setBusy(true);
    try {
      const result = mode === "login"
        ? await signInWithPassword(cleanEmail, password)
        : await signUpWithPassword(cleanEmail, password);
      if (result.error) throw result.error;
      if (mode === "signup") {
        setVerificationCode("");
        setAwaitingEmailVerification(true);
        const cooldown = Date.now() + 60 * 1000;
        signupCooldownUntilMemory = cooldown;
        setSignupCooldownUntil(cooldown);
        toast.success("تم إنشاء الحساب. أدخل رمز التحقق الذي أرسلناه إلى بريدك الإلكتروني.");
      } else {
        toast.success(mode === "login" ? "أهلا فيك" : "انعمل الحساب بنجاح");
      }
      setPassword("");
    } catch (error) {
      if (mode === "signup") {
        const raw = error instanceof Error ? error.message.toLowerCase() : String(error ?? "").toLowerCase();
        if (raw.includes("email rate limit exceeded") || raw.includes("rate limit exceeded") || raw.includes("over_email_send_rate_limit")) {
          const cooldown = Date.now() + 60 * 1000;
          signupCooldownUntilMemory = cooldown;
          setSignupCooldownUntil(cooldown);
        }
      }
      const rawMessage = error instanceof Error ? error.message.toLowerCase() : String(error ?? "").toLowerCase();
      if (mode === "login" && (rawMessage.includes("email not confirmed") || rawMessage.includes("email is not verified") || rawMessage.includes("verification required"))) {
        setVerificationCode("");
        setAwaitingEmailVerification(true);
        toast.info("هذا البريد يحتاج تأكيداً. أدخل رمز التحقق الذي أرسله الخادم إلى بريدك.");
      } else {
        toast.error(getAuthErrorMessage(error, mode));
      }
    } finally {
      setBusy(false);
    }
  };

  const resendEmailVerification = async () => {
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      toast.error("اكتب بريد إلكتروني صحيح أولاً.");
      return;
    }
    setBusy(true);
    try {
      const result = await resendNeonEmailVerification(cleanEmail);
      if (result.error) throw result.error;
      toast.success("تم طلب رمز تحقق جديد. افحص البريد الوارد ومجلد الرسائل غير المرغوبة.");
    } catch (error) {
      toast.error(getAuthErrorMessage(error, "signup"));
    } finally {
      setBusy(false);
    }
  };

  const submitEmailVerification = async () => {
    const cleanEmail = normalizeEmail(email);
    const code = verificationCode.trim();
    if (!isValidEmail(cleanEmail) || !/^\d{6}$/.test(code)) {
      toast.error("أدخل رمز التحقق المكوّن من ٦ أرقام.");
      return;
    }
    setBusy(true);
    try {
      const result = await verifyNeonEmailOtp(cleanEmail, code);
      if (result.error) throw result.error;
      setAwaitingEmailVerification(false);
      setVerificationCode("");
      setSession(await getNeonSession());
      toast.success("تم تأكيد البريد وتسجيل الدخول بنجاح.");
    } catch (error) {
      toast.error(getAuthErrorMessage(error, "signup"));
    } finally {
      setBusy(false);
    }
  };

  const createWorkspace = async () => {
    if (!neonClient || !workspaceName.trim() || !session) return;
    setBusy(true);
    try {
      const { data, error } = await neonClient.rpc("create_workspace", {
        workspace_name: workspaceName.trim(),
        display_name: displayName.trim(),
      });
      if (error) throw error;

      const createdWorkspaceId = typeof data === "string"
        ? data
        : String((data as { id?: string; create_workspace?: string } | null)?.id ?? (data as { create_workspace?: string } | null)?.create_workspace ?? "");
      if (!createdWorkspaceId) {
        throw new Error("وصل رد غير مكتمل من الخادم بعد إنشاء مساحة العمل. أعد تحميل الصفحة للتحقق من النتيجة قبل إعادة الإنشاء.");
      }

      let membership: { workspace_id: string; role: "owner" | "member" } | null = null;
      let workspaceRow: { id: string; name: string; slug: string } | null = null;
      let confirmationError: unknown = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const membershipResult = await neonClient
          .from("workspace_members")
          .select("workspace_id, role")
          .eq("user_id", session.user.id)
          .eq("active", true)
          .eq("workspace_id", createdWorkspaceId)
          .maybeSingle();
        const workspaceResult = await neonClient
          .from("workspaces")
          .select("id, name, slug")
          .eq("id", createdWorkspaceId)
          .maybeSingle();

        confirmationError = membershipResult.error ?? workspaceResult.error;
        membership = membershipResult.data as unknown as { workspace_id: string; role: "owner" | "member" } | null;
        workspaceRow = workspaceResult.data as unknown as { id: string; name: string; slug: string } | null;
        if (!confirmationError && membership && workspaceRow) break;
        if (attempt < 2) await new Promise((resolve) => window.setTimeout(resolve, 350));
      }

      if (confirmationError) throw confirmationError;
      if (!membership || !workspaceRow) {
        throw new Error("أرسل الخادم نتيجة الإنشاء لكن لم تكتمل قراءة العضوية والمساحة. لم نحاول حذف أي بيانات؛ أعد تحميل الصفحة وسيتم استرجاع المساحة من الخادم.");
      }

      const confirmedMembership = membership as { workspace_id: string; role: "owner" | "member" };
      const confirmedWorkspace = workspaceRow as { id: string; name: string; slug: string };
      const createdWorkspace = {
        id: confirmedMembership.workspace_id,
        name: confirmedWorkspace.name ?? workspaceName.trim(),
        slug: confirmedWorkspace.slug,
        role: confirmedMembership.role,
      } as Exclude<WorkspaceState, null>;

      setWorkspaceLoading(false);
      setPendingWorkspace(createdWorkspace);
      setWorkspacePassword("");
      setLocation("/" + encodeURIComponent(createdWorkspace.slug));
      toast.success("انعملت مساحة المحل — الرابط الخاص فيها صار جاهز");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      toast.error(message.includes("workspace_limit_reached") ? "وصلت للحد الأقصى: لا يمكن أن تملك أكثر من مساحتين." : message || "تعذر إنشاء مساحة العمل");
    } finally {
      setBusy(false);
    }
  };

  const enterWorkspace = async () => {
    if (!neonClient || !session || !pendingWorkspace || pendingLockLoading || pendingLockError || !pendingLockConfig || pendingLockConfigWorkspaceId !== pendingWorkspace.id) return;
    const targetWorkspace = pendingWorkspace;
    const lockConfig = pendingLockConfig;
    if (lockConfig.configured && !workspacePassword) return;
    workspaceUnlockInProgressRef.current = true;
    setBusy(true);
    try {
      if (lockConfig?.configured) {
        const { data, error } = await neonClient.rpc("verify_workspace_lock", {
          target_workspace: targetWorkspace.id,
          provided_credential: workspacePassword,
        });
        if (error) throw error;
        const result = data as { ok?: boolean; locked?: boolean; retry_after_seconds?: number } | null;
        if (!result?.ok) {
          workspaceUnlockInProgressRef.current = false;
          const seconds = Number(result?.retry_after_seconds ?? 0);
          if (result?.locked && seconds > 0) {
            toast.error("محاولات كثيرة. انتظر " + seconds + " ثانية ثم جرّب مجدداً.");
          } else {
            toast.error("قفل مساحة العمل غير صحيح.");
          }
          return;
        }
      }

      setWorkspacePassword("");
      setShowWorkspacePassword(false);
      setPendingLockLoading(false);
      setPendingLockError(false);
      workspaceUnlockInProgressRef.current = false;
      setWorkspace(targetWorkspace);
      setPendingWorkspace(null);
      toast.success("تم فتح مساحة العمل");
    } catch (error) {
      workspaceUnlockInProgressRef.current = false;
      console.error("[AleppoCenterCash] workspace unlock failed", error);
      toast.error(pendingLockConfig?.configured ? "تعذر التحقق من قفل مساحة العمل. تحقق من الاتصال ثم جرّب." : "تعذر فتح مساحة العمل. تحقق من الاتصال ثم جرّب.");
    } finally {
      setBusy(false);
    }
  };

  const joinWorkspace = async (requestedWorkspaceId?: string) => {
    const targetId = (requestedWorkspaceId ?? workspaceId).trim();
    if (!neonClient || !targetId || !session) return;
    setBusy(true);
    try {
      const { data, error } = await neonClient.rpc("join_workspace", { target_workspace: targetId });
      if (error) throw error;

      const { data: membership, error: membershipError } = await neonClient
        .from("workspace_members")
        .select("workspace_id, role, workspaces(name, slug)")
        .eq("user_id", session?.user.id ?? "")
        .eq("active", true)
        .eq("workspace_id", targetId)
        .maybeSingle();

      if (membershipError) throw membershipError;
      if (!membership) throw new Error("تم الانضمام لكن تعذر تأكيد العضوية السحابية.");

      const workspaceRow = Array.isArray(membership.workspaces) ? membership.workspaces[0] : membership.workspaces;
      const joinedWorkspace = {
        id: membership.workspace_id,
        name: workspaceRow?.name ?? data?.name ?? "مركز حلب",
        slug: workspaceRow?.slug ?? targetId.toUpperCase(),
        role: membership.role,
      } as Exclude<WorkspaceState, null>;

      setWorkspaceLoading(false);
      setPendingWorkspace(joinedWorkspace);
      setWorkspacePassword("");
      setLocation("/" + encodeURIComponent(joinedWorkspace.slug));
      toast.success("انضمّيت لمساحة المحل");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      toast.error(message.includes("workspace_limit_reached") ? "وصلت للحد الأقصى: لا يمكن أن تملك أكثر من مساحتين." : message.includes("workspace_full") ? "هذه المساحة ممتلئة." : message || "تعذر الانضمام. تأكد من Workspace ID");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="cloud-loading"><Loader2 className="spin" size={22} /> عم نجهّز الدخول…</div>;
  if (!isNeonConfigured || !neonClient) return <main className="cloud-loading"><strong>Cloud Only</strong><span>الاتصال بـ Neon غير مهيأ. الوضع المحلي غير متاح.</span></main>;
  if (session && !awaitingEmailVerification && workspace) return (
    <Home
      cloudUser={session.user}
      cloudWorkspace={workspace}
      availableWorkspaces={availableWorkspaces}
      onSwitchWorkspace={async (target) => {
        setWorkspacePassword("");
        setShowWorkspacePassword(false);
        setPendingWorkspace(target);
        setWorkspace(null);
        setLocation("/" + encodeURIComponent(target.slug));
      }}
      onJoinWorkspace={async (targetId) => {
        await joinWorkspace(targetId);
      }}
      onDeleteWorkspace={async () => {
        if (!neonClient || !workspace) return;
        setBusy(true);
        try {
          const { error } = await neonClient.rpc("delete_my_workspace", { target_workspace: workspace.id });
          if (error) throw error;
          await refreshNeonSession();
          toast.success("انحذفت مساحة العمل نهائياً");
          setWorkspace(null);
          setPendingWorkspace(null);
          setLocation("/");
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          toast.error(message.includes("not_workspace_owner") ? "حذف مساحة العمل متاح لمالك المساحة فقط." : message || "ما قدرنا نحذف مساحة العمل.");
          throw error;
        } finally {
          setBusy(false);
        }
      }}
      onCreateWorkspace={async (name) => {
        setWorkspaceName(name);
        await (async () => {
          if (!neonClient || !session) return;
          setBusy(true);
          try {
            const { data, error } = await neonClient.rpc("create_workspace", {
              workspace_name: name.trim(),
              display_name: displayName.trim(),
            });
            if (error) throw error;
            const createdWorkspaceId = typeof data === "string"
              ? data
              : String((data as { id?: string; create_workspace?: string } | null)?.id ?? (data as { create_workspace?: string } | null)?.create_workspace ?? "");
            if (!createdWorkspaceId) throw new Error("لم يصل معرّف مساحة العمل من الخادم. أعد تحميل الصفحة للتحقق قبل إعادة الإنشاء.");

            const [membershipResult, workspaceResult] = await Promise.all([
              neonClient.from("workspace_members").select("workspace_id, role").eq("user_id", session.user.id).eq("active", true).eq("workspace_id", createdWorkspaceId).maybeSingle(),
              neonClient.from("workspaces").select("id, name, slug").eq("id", createdWorkspaceId).maybeSingle(),
            ]);
            if (membershipResult.error) throw membershipResult.error;
            if (workspaceResult.error) throw workspaceResult.error;
            if (!membershipResult.data || !workspaceResult.data) {
              throw new Error("تم تنفيذ الإنشاء، لكن تعذّر تأكيد المساحة والعضوية من الخادم. أعد تحميل الصفحة لاسترجاعها قبل المحاولة مرة ثانية.");
            }
            const membership = membershipResult.data;
            const workspaceRow = workspaceResult.data;
            const createdWorkspace = {
              id: membership.workspace_id,
              name: workspaceRow.name ?? name.trim(),
              slug: workspaceRow.slug,
              role: membership.role,
            } as Exclude<WorkspaceState, null>;
            setPendingWorkspace(createdWorkspace);
            setWorkspace(null);
            setLocation("/" + encodeURIComponent(createdWorkspace.slug));
            toast.success("انعملت مساحة العمل الجديدة");
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            toast.error(message.includes("workspace_limit_reached") ? "وصلت للحد الأقصى: لا يمكن أن تملك أكثر من مساحتين." : message || "تعذر إنشاء مساحة العمل");
            throw error;
          } finally {
            setBusy(false);
          }
        })();
      }}
    />
  );
  if (session && !awaitingEmailVerification && accessLoading) return <div className="cloud-loading"><Loader2 className="spin" size={22} /> عم نتحقق من صلاحية الحساب…</div>;
  if (session && !awaitingEmailVerification && accessError) return (
    <main className="login-shell" dir="rtl"><section className="login-card"><div className="brand-mark large"><KeyRound size={30} /></div><h1>تعذر التحقق من<br /><em>صلاحية الحساب</em></h1><p className="login-copy">لم نتمكن من التحقق من حالة الموافقة والاشتراك من Neon. لن نسمح بالدخول قبل اكتمال التحقق.</p><button className="primary-btn full" onClick={() => setAccessRetry((value) => value + 1)}>إعادة التحقق <ArrowLeft size={17} /></button><button className="text-btn auth-signout" onClick={() => { void signOutNeon(); }}>تسجيل الخروج</button></section></main>
  );
  if (session && !awaitingEmailVerification && routeSlug === "ADMIN" && appAccess?.is_admin) return <AdminDashboard onBack={() => setLocation("/")} />;
  if (session && !awaitingEmailVerification && routeSlug === "ADMIN" && !appAccess?.is_admin) return <main className="login-shell" dir="rtl"><section className="login-card"><div className="brand-mark large"><KeyRound size={30} /></div><h1>غير مصرح<br /><em>بالوصول</em></h1><p className="login-copy">لوحة الإدارة مخصصة لحساب الأدمن فقط.</p><button className="primary-btn full" onClick={() => setLocation("/")}>العودة <ArrowLeft size={17} /></button></section></main>;
  if (session && !awaitingEmailVerification && appAccess && !appAccess.has_access) {
    const expired = appAccess.status === "trial" && appAccess.trial_ends_at && new Date(appAccess.trial_ends_at).getTime() <= Date.now();
    const suspended = appAccess.status === "suspended";
    return <main className="login-shell" dir="rtl"><div className="login-ambient ambient-one" /><div className="login-ambient ambient-two" /><section className="login-card">
      <div className="brand-mark large"><KeyRound size={30} /></div><div className="eyebrow">ALEPPO CENTER CASH <span>•</span> ACCOUNT REVIEW</div>
      <h1>{suspended ? "تم إيقاف" : expired ? "انتهت فترة" : "حسابك بانتظار"}<br /><em>{suspended ? "الوصول" : expired ? "التجربة" : "موافقة الإدارة"}</em></h1>
      <p className="login-copy">{suspended ? "الوصول إلى البرنامج موقوف حالياً. تواصل مع الإدارة عبر واتساب لمراجعة حالة حسابك." : expired ? "انتهت الأيام التجريبية الخمسة. تواصل مع الإدارة لتفعيل الاشتراك ومتابعة استخدام البرنامج." : "تم تسجيل حسابك بنجاح. يرجى الانتظار حتى يوافق الأدمن على دخولك، أو التواصل معه عبر واتساب."}</p>
      {appAccess.status === "trial" && appAccess.trial_ends_at && <div className="privacy-note"><Clock3 size={16} /> نهاية التجربة: {new Date(appAccess.trial_ends_at).toLocaleString("ar-SY")}</div>}
      <button className="primary-btn full" onClick={() => setAccessRetry((value) => value + 1)}><RefreshCw size={17} /> تحقق من الموافقة</button><button className="text-btn auth-signout" onClick={() => { void signOutNeon(); }}>تسجيل الخروج</button>
    </section></main>;
  }

  if (session && !awaitingEmailVerification && workspaceLoading) return <div className="cloud-loading"><Loader2 className="spin" size={22} /> عم نتحقق من مساحة المحل…</div>;

  if (session && !awaitingEmailVerification && workspaceLoadError) return (
    <main className="login-shell" dir="rtl">
      <section className="login-card">
        <div className="brand-mark large"><Building2 size={30} /></div>
        <h1>تعذر تحميل<br /><em>مساحة العمل</em></h1>
        <p className="login-copy">لم نتمكن من قراءة العضوية والمساحات من Neon. بياناتك على الخادم لم تُحذف، ولن نعرض شاشة إنشاء مساحة جديدة حتى نتأكد من نتيجة القراءة.</p>
        <button className="primary-btn full" onClick={() => setWorkspaceLoadRetry((value) => value + 1)}><Building2 size={17} /> إعادة فحص بيانات الخادم <ArrowLeft size={17} /></button>
        <button className="text-btn auth-signout" onClick={() => { void signOutNeon(); }}>تسجيل الخروج</button>
      </section>
    </main>
  );

  if (session && !awaitingEmailVerification && pendingWorkspace && (pendingLockLoading || pendingLockConfigWorkspaceId !== pendingWorkspace.id) && !pendingLockError) {
    return <div className="cloud-loading"><Loader2 className="spin" size={22} /> عم نحمّل طريقة قفل مساحة العمل من الخادم…</div>;
  }

  if (session && !awaitingEmailVerification && pendingWorkspace && pendingLockError) {
    return (
      <main className="login-shell" dir="rtl">
        <section className="login-card">
          <div className="brand-mark large"><KeyRound size={30} /></div>
          <h1>تعذر تحميل<br /><em>قفل المساحة</em></h1>
          <p className="login-copy">لن نتجاوز قفل مساحة العمل بدون التحقق من إعداد الخادم.</p>
          <button className="primary-btn full" onClick={() => setLockConfigRetry((value) => value + 1)}><KeyRound size={17} /> إعادة المحاولة <ArrowLeft size={17} /></button>
          <button className="text-btn auth-signout" onClick={() => { void signOutNeon(); }}>مو أنت؟ سجّل خروج</button>
        </section>
      </main>
    );
  }

  if (session && !awaitingEmailVerification && pendingWorkspace) {
    return (
      <main className="login-shell" dir="rtl">
        <div className="login-ambient ambient-one" /><div className="login-ambient ambient-two" />
        <section className="login-card">
          <div className="brand-mark large"><KeyRound size={30} strokeWidth={1.8} /></div>
          <div className="eyebrow">ALEPPO CENTER CASH <span>•</span> WORKSPACE</div>
          <h1>مساحة<br /><em>{pendingWorkspace.name}</em></h1>
          <p className="login-copy">
            {pendingLockConfig?.configured
              ? pendingLockConfig.lock_type === "pin"
                ? "أدخل رمز PIN المشترك المكوّن من ٤ أرقام لفتح مساحة العمل."
                : pendingLockConfig.lock_type === "pattern"
                  ? "ارسم نمط الدخول المشترك الذي اختاره مالك المساحة."
                  : "أدخل كلمة مرور مساحة العمل المشتركة."
              : "لا يوجد قفل مشترك لهذه المساحة. حسابك مسجّل كعضو نشط؛ ادخل مباشرة دون كلمة مرور إضافية."}
          </p>
          {pendingLockConfig?.configured && (
            <>
              <label className="field-label" htmlFor="workspace-password">
                {pendingLockConfig.lock_type === "pin" ? "رمز PIN للمساحة" : pendingLockConfig.lock_type === "pattern" ? "نمط الشاشة للمساحة" : "كلمة مرور المساحة"}
              </label>
              {pendingLockConfig.lock_type === "pattern" ? (
                <PatternLockPad value={workspacePassword} onChange={setWorkspacePassword} label="ارسم نمط المساحة" />
              ) : (
                <div className="key-input-wrap password-input-wrap">
                  <input
                    id="workspace-password"
                    type={showWorkspacePassword ? "text" : "password"}
                    value={workspacePassword}
                    onChange={(event) => setWorkspacePassword(pendingLockConfig.lock_type === "pin" ? event.target.value.replace(/\D/g, "").slice(0, 4) : event.target.value)}
                    onKeyDown={(event) => { if (event.key === "Enter") void enterWorkspace(); }}
                    placeholder={pendingLockConfig.lock_type === "pin" ? "أدخل ٤ أرقام" : "أدخل قفل المساحة"}
                    dir={pendingLockConfig.lock_type === "pin" ? "ltr" : "auto"}
                    inputMode={pendingLockConfig.lock_type === "pin" ? "numeric" : "text"}
                    maxLength={pendingLockConfig.lock_type === "pin" ? 4 : 128}
                    autoComplete="off"
                    autoFocus
                  />
                  {pendingLockConfig.lock_type === "password" && (
                    <button type="button" className="password-toggle" aria-label={showWorkspacePassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} aria-pressed={showWorkspacePassword} onClick={() => setShowWorkspacePassword((visible) => !visible)}>{showWorkspacePassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  )}
                </div>
              )}
            </>
          )}
          <button className="primary-btn full" disabled={busy || (pendingLockConfig?.configured === true && !workspacePassword) || pendingLockLoading} onClick={() => void enterWorkspace()}>
            {busy ? <Loader2 className="spin" size={17} /> : <KeyRound size={17} />}
            {pendingLockConfig?.configured ? "فتح مساحة العمل" : "دخول إلى مساحة العمل"}
            <ArrowLeft size={17} />
          </button>
          <div className="privacy-note"><KeyRound size={16} /> {pendingLockConfig?.configured ? "طريقة الدخول مشتركة ومحفوظة على الخادم لجميع أعضاء هذه المساحة." : "يلزم تسجيل الدخول بحسابك وعضوية نشطة؛ لا توجد كلمة مرور إضافية للمساحة."}</div>
          <button className="text-btn auth-signout" onClick={() => { void signOutNeon(); }}>مو أنت؟ سجّل خروج</button>
        </section>
      </main>
    );
  }

  if (session && !awaitingEmailVerification && !workspace) {
    return (
      <main className="login-shell" dir="rtl">
        <section className="login-card onboarding-card">
          <div className="brand-mark large"><Building2 size={30} strokeWidth={1.8} /></div>
          <div className="eyebrow">ALEPPO CENTER CASH <span>•</span> WORKSPACE</div>
          <h1>خلّينا نجهّز<br /><em>مساحة المحل.</em></h1>
          <p className="login-copy">حسابك جاهز. أنشئ مساحة عمل جديدة، أو اختر صراحةً إحدى المساحات التي تملك عضوية فيها.</p>
          {appAccess?.is_admin && <button className="secondary-btn full" onClick={() => setLocation("/admin")}><ShieldCheck size={17} /> فتح لوحة إدارة الحسابات</button>}
          {availableWorkspaces.length > 0 && (
            <div className="existing-workspaces">
              <label className="field-label">مساحات العمل الحالية</label>
              {availableWorkspaces.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="secondary-btn full"
                  disabled={busy}
                  onClick={() => {
                    setPendingWorkspace(item);
                    setLocation("/" + encodeURIComponent(item.slug));
                  }}
                >
                  <Building2 size={17} /> فتح {item.name}
                </button>
              ))}
              <div className="login-divider"><span>أو أنشئ مساحة مستقلة جديدة</span></div>
            </div>
          )}
          <label className="field-label" htmlFor="display-name">اسمك</label>
          <div className="key-input-wrap"><input id="display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="مثلاً: أبو محمد" /></div>
          <label className="field-label" htmlFor="workspace-name">اسم المحل — للمالك</label>
          <div className="key-input-wrap"><input id="workspace-name" value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} placeholder="Aleppo Center Cash" /></div>
          <button className="primary-btn full" disabled={busy} onClick={() => void createWorkspace()}><Building2 size={17} /> إنشاء مساحة للمالك <ArrowLeft size={17} /></button>
          <div className="login-divider"><span>أو انضم كشريك</span></div>
          <label className="field-label" htmlFor="workspace-id">Workspace ID</label>
          <div className="key-input-wrap"><input id="workspace-id" value={workspaceId} onChange={(event) => setWorkspaceId(event.target.value)} placeholder="الصقه هون" dir="ltr" /></div>
          <button className="secondary-btn full" disabled={busy} onClick={() => void joinWorkspace()}><UserPlus size={17} /> انضم لمساحة موجودة</button>
          <button className="text-btn auth-signout" onClick={() => { void signOutNeon(); }}>مو أنت؟ سجّل خروج</button>
        </section>
      </main>
    );
  }

  return (
    <main className="login-shell" dir="rtl">
      <div className="login-ambient ambient-one" /><div className="login-ambient ambient-two" />
      <section className="login-card">
        <div className="login-brand-logo"><img src="/redro-mark.svg" alt="Redro" /></div>
        <div className="eyebrow">ALEPPO CENTER CASH <span>•</span> SHARED SPACE</div>
        <h1>حساباتكم،<br /><em>بنفس الصفحة.</em></h1>
        <p className="login-copy">{mode === "signup" ? "أنشئ حسابك أولاً. بعد تأكيد البريد، يبقى الدخول بانتظار موافقة الإدارة." : "دخول آمن لصاحب المحل وشريكه، مع نفس الحسابات وتحديثات مباشرة."}</p>
        {!awaitingEmailVerification ? <>
          <div className="auth-tabs"><button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}><LogIn size={15} /> تسجيل الدخول</button><button className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}><UserPlus size={15} /> حساب جديد</button></div>
          
          <div className="login-divider"><span>أو باستخدام البريد الإلكتروني</span></div>
          <label className="field-label" htmlFor="auth-email">البريد الإلكتروني</label>
          <div className="key-input-wrap"><input id="auth-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" dir="ltr" autoComplete="email" /></div>
          <label className="field-label" htmlFor="auth-password">كلمة المرور</label>
          <div className="key-input-wrap password-input-wrap"><input id="auth-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void submitAuth(); }} placeholder="٨ محارف أو أكتر" dir="ltr" autoComplete={mode === "login" ? "current-password" : "new-password"} /><button type="button" className="password-toggle" aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
          <button className="primary-btn full" disabled={busy || (mode === "signup" && signupCooldownUntil > Date.now())} onClick={() => void submitAuth()}>{busy ? <Loader2 className="spin" size={17} /> : mode === "login" ? <LogIn size={17} /> : <UserPlus size={17} />}{mode === "login" ? "فوت على الحساب" : signupCooldownUntil > Date.now() ? `انتظر ${Math.ceil((signupCooldownUntil - Date.now()) / 1000)}ث` : "إنشاء حساب"}<ArrowLeft size={17} /></button>
        </> : <>
          <p className="login-copy">أرسلنا رمز تحقق إلى <strong dir="ltr">{email}</strong>. أدخله لإكمال إنشاء حسابك على Neon.</p>
          <label className="field-label" htmlFor="auth-otp">رمز التحقق</label>
          <div className="key-input-wrap"><input id="auth-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={verificationCode} onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))} onKeyDown={(event) => { if (event.key === "Enter") void submitEmailVerification(); }} placeholder="000000" dir="ltr" /></div>
          <button className="primary-btn full" disabled={busy || verificationCode.length !== 6} onClick={() => void submitEmailVerification()}>{busy ? <Loader2 className="spin" size={17} /> : <KeyRound size={17} />} تأكيد البريد الإلكتروني <ArrowLeft size={17} /></button>
          <button className="text-btn" disabled={busy} onClick={() => void resendEmailVerification()}>إعادة إرسال رمز التحقق</button>
          <button className="text-btn auth-signout" disabled={busy} onClick={() => { setAwaitingEmailVerification(false); setVerificationCode(""); }}>العودة لتسجيل الدخول</button>
        </>}
        <div className="privacy-note"><KeyRound size={16} /> مصادقة Neon وحماية صلاحيات قاعدة البيانات</div>
      </section>
      <footer className="login-footer">Aleppo Center Cash <span>© 2026</span></footer>
    </main>
  );
}
