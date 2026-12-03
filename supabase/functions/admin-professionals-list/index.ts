// Admin: list all professionals with filters. Returns rich data for moderation.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;
  if (!auth.isGlobalAdmin) return errorResponse("auth.forbidden", 403);

  let body: { search?: string; featured?: boolean; page?: number; pageSize?: number } = {};
  try { body = await req.json(); } catch { /* ignore */ }

  const page = Math.max(1, Number(body.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(body.pageSize ?? 30)));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = auth.admin
    .from("professionals")
    .select("id, user_id, display_name, headline, city, state, whatsapp, avatar_url, is_featured, is_online, accepting_clients, rating_avg, rating_count, created_at, categories(name, slug, icon)", { count: "exact" })
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (body.search?.trim()) {
    const term = `%${body.search.trim()}%`;
    q = q.or(`display_name.ilike.${term},headline.ilike.${term},city.ilike.${term}`);
  }
  if (typeof body.featured === "boolean") q = q.eq("is_featured", body.featured);

  const { data, error, count } = await q;
  if (error) return errorResponse("admin.professionals.listFailed", 500, error.message);
  return jsonResponse({ data: { rows: data ?? [], total: count ?? 0, page, pageSize }, error: null });
});
