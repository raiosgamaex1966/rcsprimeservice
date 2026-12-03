// Public, unauthenticated endpoint.
// Given an email, returns ONLY whether the account is deactivated and an
// optional reason. Never reveals whether the email exists or any other
// profile data — both "unknown email" and "active account" return the same
// shape (deactivated:false, reason:null) to avoid user-enumeration.
//
// Body: { email: string }
// Response: { data: { deactivated: boolean, reason: string | null }, error: null }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function errorResponse(code: string, status = 400, message?: string) {
  return jsonResponse(
    { data: null, error: { code, message: message ?? code } },
    status,
  );
}

const SAFE_DEFAULT = {
  data: { deactivated: false, reason: null as string | null },
  error: null,
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return errorResponse("http.methodNotAllowed", 405, "Method not allowed");
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return errorResponse("server.misconfiguration", 500, "Server misconfiguration");
  }

  let body: { email?: unknown };
  try {
    body = await req.json();
  } catch {
    return errorResponse("http.invalidJson", 400, "Invalid JSON body");
  }

  const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  // Basic length + shape guard. Don't run heavy validation; we want this fast.
  if (rawEmail.length < 3 || rawEmail.length > 254 || !rawEmail.includes("@")) {
    return jsonResponse(SAFE_DEFAULT);
  }

  try {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: profile } = await admin
      .from("profiles")
      .select("deactivated_at, deactivation_reason")
      .ilike("email", rawEmail)
      .maybeSingle();

    if (!profile || !profile.deactivated_at) {
      // Unknown OR active — same response (no enumeration leak).
      return jsonResponse(SAFE_DEFAULT);
    }

    return jsonResponse({
      data: {
        deactivated: true,
        reason: profile.deactivation_reason ?? null,
      },
      error: null,
    });
  } catch (err) {
    console.error("account-status error", err);
    return jsonResponse(SAFE_DEFAULT);
  }
});
