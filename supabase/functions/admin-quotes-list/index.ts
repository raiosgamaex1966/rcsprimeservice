// Admin: list service quotes, optionally filtered by city / status. Aggregates by city for the panel.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;
  if (!auth.isGlobalAdmin) return errorResponse("auth.forbidden", 403);

  let body: { city?: string; status?: string; page?: number; pageSize?: number } = {};
  try { body = await req.json(); } catch { /* ignore */ }

  const page = Math.max(1, Number(body.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(body.pageSize ?? 30)));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = auth.admin
    .from("service_quotes")
    .select("id, professional_id, client_name, client_email, client_phone, message, status, created_at, professionals!inner(display_name, city, state)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (body.city?.trim()) {
    q = q.ilike("professionals.city", `%${body.city.trim()}%`);
  }
  if (body.status && body.status !== "all") q = q.eq("status", body.status);

  const { data, error, count } = await q;
  if (error) return errorResponse("admin.quotes.listFailed", 500, error.message);

  // Aggregate counts per city from full set (best-effort: use current page rows + a dedicated count query)
  const { data: cityAgg } = await auth.admin
    .from("service_quotes")
    .select("professional_id, professionals!inner(city)")
    .limit(1000);
  const byCity: Record<string, number> = {};
  (cityAgg ?? []).forEach((r) => {
    const c = (r as { professionals?: { city?: string | null } | null }).professionals?.city || "—";
    byCity[c] = (byCity[c] ?? 0) + 1;
  });
  const cities = Object.entries(byCity)
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  return jsonResponse({ data: { rows: data ?? [], total: count ?? 0, page, pageSize, cities }, error: null });
});
