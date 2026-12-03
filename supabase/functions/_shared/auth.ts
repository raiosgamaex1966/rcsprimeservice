// Shared auth + tenant resolution helper for all Edge Functions.
// Verifies the JWT, loads the user's tenant_id from profiles, and
// returns ready-to-use clients. Never trust tenant_id from the body.

import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export type AuthContext = {
  userId: string;
  tenantId: string;
  email: string | null;
  isGlobalAdmin: boolean;
  // Service-role client (bypasses RLS) — use ONLY after authorization checks.
  admin: SupabaseClient;
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/**
 * Erro padronizado: { code, message?, details? }.
 * - `code` é estável e usado pelo frontend para mapear em i18n (ex.: "items.titleRequired").
 * - `message` é uma fallback humana em PT-BR caso o frontend não conheça o code.
 * - `status` HTTP segue convenção REST.
 */
export function errorResponse(
  code: string,
  status = 400,
  message?: string,
  details?: Record<string, unknown>,
): Response {
  return jsonResponse(
    {
      data: null,
      error: {
        code,
        message: message ?? code,
        ...(details ? { details } : {}),
      },
    },
    status,
  );
}

export async function requireAuth(req: Request): Promise<AuthContext | Response> {
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !ANON_KEY) {
    return errorResponse("server.misconfiguration", 500, "Server misconfiguration");
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return errorResponse("auth.missingToken", 401, "Missing authorization header");
  }

  // Validate JWT by asking auth with the user's token
  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData.user) {
    return errorResponse("auth.invalidToken", 401, "Invalid or expired token");
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("tenant_id, deactivated_at")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (profileErr || !profile) {
    return errorResponse("auth.profileNotFound", 403, "Profile not found");
  }

  if ((profile as { deactivated_at: string | null }).deactivated_at) {
    return errorResponse("auth.accountDeactivated", 403, "account_deactivated");
  }

  // Best-effort global-admin lookup; failures default to false.
  let isGlobalAdmin = false;
  const { data: adminData } = await admin.rpc("is_global_admin", {
    _user_id: userData.user.id,
  });
  if (adminData === true) isGlobalAdmin = true;

  return {
    userId: userData.user.id,
    tenantId: profile.tenant_id,
    email: userData.user.email ?? null,
    isGlobalAdmin,
    admin,
  };
}
