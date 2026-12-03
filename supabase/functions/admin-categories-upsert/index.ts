// Admin: create or update a category. Only global admins.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;
  if (!auth.isGlobalAdmin) return errorResponse("auth.forbidden", 403);

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return errorResponse("http.invalidJson", 400); }

  const id = typeof body.id === "string" && body.id ? body.id : null;
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  const slug = typeof body.slug === "string"
    ? body.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 80)
    : "";
  const icon = typeof body.icon === "string" ? body.icon.trim().slice(0, 60) || null : null;
  const sort_order = typeof body.sort_order === "number" ? Math.max(0, Math.floor(body.sort_order)) : 0;
  const active = typeof body.active === "boolean" ? body.active : true;

  if (name.length < 2) return errorResponse("admin.categories.nameRequired", 400);
  if (slug.length < 2) return errorResponse("admin.categories.slugRequired", 400);

  if (id) {
    const { data, error } = await auth.admin
      .from("categories")
      .update({ name, slug, icon, sort_order, active })
      .eq("id", id)
      .select("id, name, slug, icon, sort_order, active")
      .single();
    if (error) return errorResponse("admin.categories.saveFailed", 500, error.message);
    return jsonResponse({ data, error: null });
  }

  const { data, error } = await auth.admin
    .from("categories")
    .insert({ name, slug, icon, sort_order, active })
    .select("id, name, slug, icon, sort_order, active")
    .single();
  if (error) {
    const msg = (error.message || "").toLowerCase();
    if (msg.includes("duplicate") || msg.includes("unique")) return errorResponse("admin.categories.slugTaken", 409);
    return errorResponse("admin.categories.saveFailed", 500, error.message);
  }
  return jsonResponse({ data, error: null }, 201);
});
