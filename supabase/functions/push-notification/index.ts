import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Payload = {
  workspace_id?: string;
  action?: string;
  entity?: string;
  title?: string;
  body?: string;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const oneSignalKey = Deno.env.get("ONESIGNAL_API_KEY");
    const oneSignalAppId = Deno.env.get("ONESIGNAL_APP_ID") ?? "f6633fb2-0f0a-443e-a2af-c01f1251819e";

    if (!supabaseUrl || !serviceRoleKey || !oneSignalKey) {
      throw new Error("push_service_not_configured");
    }

    const token = authHeader.slice("Bearer ".length);
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await req.json() as Payload;
    if (!payload.workspace_id || !payload.title || !payload.body) {
      return new Response(JSON.stringify({ error: "workspace_id_title_body_required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: actorMembership, error: membershipError } = await admin
      .from("workspace_members")
      .select("workspace_id")
      .eq("workspace_id", payload.workspace_id)
      .eq("user_id", authData.user.id)
      .eq("active", true)
      .maybeSingle();

    if (membershipError) throw membershipError;
    if (!actorMembership) {
      return new Response(JSON.stringify({ error: "workspace_access_denied" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: members, error: membersError } = await admin
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", payload.workspace_id)
      .eq("active", true)
      .neq("user_id", authData.user.id);

    if (membersError) throw membersError;

    const externalIds = (members ?? []).map((member) => member.user_id).filter(Boolean);

    if (!externalIds.length) {
      return new Response(JSON.stringify({ sent: 0, reason: "no_other_members" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const oneSignalResponse = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${oneSignalKey}`,
      },
      body: JSON.stringify({
        app_id: oneSignalAppId,
        target_channel: "push",
        include_aliases: { external_id: externalIds },
        headings: { en: payload.title, ar: payload.title },
        contents: { en: payload.body, ar: payload.body },
        data: {
          source: "aleppo-center-cash",
          workspace_id: payload.workspace_id,
          action: payload.action ?? "",
          entity: payload.entity ?? "",
        },
      }),
    });

    const oneSignalData = await oneSignalResponse.json().catch(() => ({}));

    if (!oneSignalResponse.ok) {
      console.error("[push-notification] OneSignal error", oneSignalResponse.status, oneSignalData);
      return new Response(JSON.stringify({ error: "onesignal_error", details: oneSignalData }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({
      sent: externalIds.length,
      recipients: externalIds,
      onesignal: oneSignalData,
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[push-notification] error", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "unknown_error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
