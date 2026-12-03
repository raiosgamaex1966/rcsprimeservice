import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  let body: { as?: "client" | "professional"; page?: number; pageSize?: number; sort?: "newest" | "oldest" } = {};
  try { body = await req.json(); } catch { /* ignore */ }
  const mode = body.as === "professional" ? "professional" : "client";

  const page = Math.max(1, Number(body.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(body.pageSize ?? 10)));
  const ascending = body.sort === "oldest";
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = auth.admin
    .from("service_quotes")
    .select(
      "id, professional_id, client_user_id, client_name, client_email, client_phone, message, status, created_at, professionals(display_name, city, state, avatar_url)",
      { count: "exact" },
    )
    .order("created_at", { ascending })
    .range(from, to);

  if (mode === "professional") {
    const { data: pro } = await auth.admin.from("professionals").select("id").eq("user_id", auth.userId).maybeSingle();
    if (!pro) return jsonResponse({ data: { rows: [], total: 0, page, pageSize }, error: null });
    query = query.eq("professional_id", pro.id);
  } else {
    query = query.eq("client_user_id", auth.userId);
  }

  const { data, error, count } = await query;
  if (error) return errorResponse("quotes.listFailed", 500, error.message);
  return jsonResponse({ data: { rows: data ?? [], total: count ?? 0, page, pageSize }, error: null });
});
