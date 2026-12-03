// Admin: deactivate a category (soft delete by toggling active=false).
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;
  if (!auth.isGlobalAdmin) return errorResponse("auth.forbidden", 403);

  let body: { id?: string } = {};
  try { body = await req.json(); } catch { return errorResponse("http.invalidJson", 400); }
  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return errorResponse("admin.categories.idRequired", 400);

  const { error } = await auth.admin.from("categories").update({ active: false }).eq("id", id);
  if (error) return errorResponse("admin.categories.deleteFailed", 500, error.message);
  return jsonResponse({ data: { ok: true }, error: null });
});
