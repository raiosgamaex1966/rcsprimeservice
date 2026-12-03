// Records the user's acceptance of legal documents (Terms + Privacy)
// on their own profile. Authenticated; uses requireAuth() for tenant
// isolation. The version string is server-controlled — we ignore any
// client-supplied version to prevent forgery.
//
// Body: {} (empty)
// Response: { data: { accepted_at: string, version: string }, error: null }

import { requireAuth, jsonResponse, errorResponse, corsHeaders } from "../_shared/auth.ts";

// Bump this whenever the legal documents change in a meaningful way.
// Must match the version declared in the frontend (src/lib/legal.ts).
const CURRENT_TERMS_VERSION = "2026-04-19";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405, "Method not allowed");

  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  const acceptedAt = new Date().toISOString();

  const { error } = await ctx.admin
    .from("profiles")
    .update({
      terms_accepted_at: acceptedAt,
      terms_version: CURRENT_TERMS_VERSION,
    })
    .eq("id", ctx.userId);

  if (error) {
    console.error("accept-terms update failed", error);
    return errorResponse("terms.acceptFailed", 500, "Não foi possível registrar o aceite. Tente novamente.");
  }

  return jsonResponse({
    data: { accepted_at: acceptedAt, version: CURRENT_TERMS_VERSION },
    error: null,
  });
});
