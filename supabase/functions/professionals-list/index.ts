import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/auth.ts";

// Cache em memória apenas para a chamada "destaques da home" — payload pequeno
// e mudança rara. TTL curto (60s) garante atualização sem recarregar manual.
type FeaturedCacheEntry = { data: unknown; expiresAt: number };
let featuredCache: FeaturedCacheEntry | null = null;
const FEATURED_TTL_MS = 60 * 1000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  let body: { search?: string; categorySlug?: string; city?: string; state?: string; featured?: boolean; page?: number; pageSize?: number } = {};
  try { body = await req.json(); } catch { /* allow empty */ }

  const page = Math.max(1, Number(body.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Number(body.pageSize ?? 20)));

  // Fast-path: home page pede `featured=true, pageSize<=12` sem outros filtros.
  // Servimos do cache em memória (1min). Sem COUNT, sem joins extras.
  const isFeaturedHomeQuery =
    body.featured === true &&
    !body.search &&
    !body.categorySlug &&
    !body.city &&
    !body.state &&
    page === 1 &&
    pageSize <= 12;

  const now = Date.now();
  if (isFeaturedHomeQuery && featuredCache && featuredCache.expiresAt > now) {
    return jsonResponse({ data: featuredCache.data, error: null });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  // Filtros aplicáveis a ambas as queries (lista paginada e count exato).
  const applyFilters = <T extends { or: Function; ilike: Function; eq: Function }>(qb: T): T => {
    let q = qb;
    if (body.search && body.search.trim()) {
      // Remove caracteres reservados de filtro PostgREST (vírgula, parênteses) para evitar quebra de sintaxe no .or()
      const clean = body.search.trim().replace(/[,()]/g, " ").replace(/[%_]/g, "\\$&").trim();
      if (clean) {
        const term = `%${clean}%`;
        q = q.or(`display_name.ilike.${term},headline.ilike.${term},bio.ilike.${term}`) as T;
      }
    }
    if (body.city && body.city.trim()) {
      const cleanCity = body.city.trim().replace(/[%_]/g, "\\$&");
      q = q.ilike("city", `%${cleanCity}%`) as T;
    }
    if (body.state && body.state.trim()) q = q.eq("state", body.state.trim().toUpperCase()) as T;
    if (body.featured) q = q.eq("is_featured", true) as T;
    return q;
  };

  // Resolve categoria (uma vez) — usado tanto na lista quanto no count.
  let categoryId: string | null = null;
  if (body.categorySlug) {
    const { data: cat } = await admin
      .from("categories")
      .select("id")
      .eq("slug", body.categorySlug)
      .maybeSingle();
    categoryId = cat?.id ?? null;
    // Slug informado mas inexistente: devolve resultado vazio determinístico.
    if (!categoryId) {
      const emptyPayload = { rows: [], total: 0, page, pageSize, totalPages: 0 };
      return jsonResponse({ data: emptyPayload, error: null });
    }
  }

  // Busca administradores para excluí-los da listagem
  const { data: adminProfiles } = await admin.from("profiles").select("id").eq("kind", "admin");
  const adminIds = adminProfiles?.map((p) => p.id) ?? [];

  // 1) Query de dados (sem count — barata).
  let listQ = admin
    .from("professionals")
    .select(
      "id, user_id, display_name, headline, bio, city, state, whatsapp, avatar_url, years_experience, is_featured, is_online, accepting_clients, rating_avg, rating_count, category_id, categories(name, slug, icon)",
    )
    .order("is_featured", { ascending: false })
    .order("rating_avg", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, to);
  listQ = applyFilters(listQ);
  if (categoryId) listQ = listQ.eq("category_id", categoryId);
  if (adminIds.length > 0) listQ = listQ.not("user_id", "in", `(${adminIds.join(",")})`);

  // 2) Query de count REAL via head:true (sem trazer linhas, mas COUNT exato).
  //    Para destaques da home pulamos — payload pequeno e cache em memória.
  const listPromise = listQ;
  let countPromise: Promise<{ count: number | null; error: unknown }> | null = null;
  if (!isFeaturedHomeQuery) {
    let countQ = admin
      .from("professionals")
      .select("id", { count: "exact", head: true });
    countQ = applyFilters(countQ);
    if (categoryId) countQ = countQ.eq("category_id", categoryId);
    if (adminIds.length > 0) countQ = countQ.not("user_id", "in", `(${adminIds.join(",")})`);
    countPromise = countQ as unknown as Promise<{ count: number | null; error: unknown }>;
  }

  const [listRes, countRes] = await Promise.all([
    listPromise,
    countPromise ?? Promise.resolve({ count: null, error: null }),
  ]);

  if (listRes.error) {
    console.error("professionals-list", listRes.error);
    return errorResponse("professionals.listFailed", 500, listRes.error.message);
  }
  if (countRes.error) {
    console.error("professionals-list count", countRes.error);
    return errorResponse("professionals.listFailed", 500, String((countRes.error as { message?: string }).message ?? "count failed"));
  }

  const rows = listRes.data ?? [];
  // Total real: para destaques (sem count) usamos o tamanho da página retornada.
  const total = isFeaturedHomeQuery ? rows.length : (countRes.count ?? 0);
  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1;

  const payload = {
    rows,
    total,
    page,
    pageSize,
    totalPages: total === 0 ? 0 : totalPages,
  };

  if (isFeaturedHomeQuery) {
    featuredCache = { data: payload, expiresAt: now + FEATURED_TTL_MS };
  }

  return jsonResponse({ data: payload, error: null });
});

