import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  let body: { search?: string; city?: string; state?: string; categorySlug?: string; type?: string; page?: number; pageSize?: number } = {};
  try { body = await req.json(); } catch { /* allow */ }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const page = Math.max(1, Number(body.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Number(body.pageSize ?? 20)));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = admin
    .from("jobs")
    .select("id, title, description, city, state, job_type, contact_whatsapp, contact_email, created_at, category_id, categories(name, slug, icon)", { count: "exact" })
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (body.search?.trim()) {
    const clean = body.search.trim().replace(/[,()]/g, " ").replace(/[%_]/g, "\\$&").trim();
    if (clean) {
      const term = `%${clean}%`;
      q = q.or(`title.ilike.${term},description.ilike.${term}`);
    }
  }
  if (body.city?.trim()) q = q.ilike("city", `%${body.city.trim().replace(/[%_]/g, "\\$&")}%`);
  if (body.state) q = q.eq("state", body.state.toUpperCase());
  if (body.type) q = q.eq("job_type", body.type);

  if (body.categorySlug) {
    const { data: cat } = await admin.from("categories").select("id").eq("slug", body.categorySlug).maybeSingle();
    if (cat?.id) q = q.eq("category_id", cat.id);
  }

  const { data, error, count } = await q;
  if (error) return errorResponse("jobs.listFailed", 500, error.message);
  return jsonResponse({ data: { rows: data ?? [], total: count ?? 0, page, pageSize }, error: null });
});
