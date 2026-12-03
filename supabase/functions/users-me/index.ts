// Lightweight "who am I" — returns the caller's profile + isGlobalAdmin flag.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST" && req.method !== "GET") {
    return errorResponse("Method not allowed", 405);
  }

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  const { data: profile } = await auth.admin
    .from("profiles")
    .select("kind, full_name, email, avatar_url")
    .eq("id", auth.userId)
    .maybeSingle();

  return jsonResponse({
    data: {
      userId: auth.userId,
      email: auth.email,
      tenantId: auth.tenantId,
      isGlobalAdmin: auth.isGlobalAdmin,
      kind: (profile as { kind?: string } | null)?.kind ?? "client",
      fullName: (profile as { full_name?: string } | null)?.full_name ?? null,
      avatarUrl: (profile as { avatar_url?: string } | null)?.avatar_url ?? null,
    },
    error: null,
  });
});
