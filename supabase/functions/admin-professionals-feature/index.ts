// Admin: toggle is_featured on a professional.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;
  if (!auth.isGlobalAdmin) return errorResponse("auth.forbidden", 403);

  let body: { id?: string; featured?: boolean } = {};
  try { body = await req.json(); } catch { return errorResponse("http.invalidJson", 400); }
  const id = typeof body.id === "string" ? body.id : "";
  const featured = typeof body.featured === "boolean" ? body.featured : null;
  if (!id) return errorResponse("admin.professionals.idRequired", 400);
  if (featured == null) return errorResponse("admin.professionals.featuredRequired", 400);

  const { data, error } = await auth.admin
    .from("professionals")
    .update({ is_featured: featured })
    .eq("id", id)
    .select("id, is_featured")
    .single();
  if (error) return errorResponse("admin.professionals.updateFailed", 500, error.message);
  return jsonResponse({ data, error: null });
});
