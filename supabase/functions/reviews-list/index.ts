import { corsHeaders, errorResponse, jsonResponse } from "../_shared/auth.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// Public: list reviews for a professional with pagination.
//
// In-memory cache (per warm worker instance):
//   key: `${tenant_id}:${professional_id}:${page}:${pageSize}`
//   ttl: 30s
// Multi-tenant safety: tenant_id is derived from the professional row, so
// requests for the same professional_id always hit the same tenant slot,
// and tenants never share entries.
type CacheEntry = {
  payload: { rows: unknown[]; total: number };
  expiresAt: number;
};
const CACHE_TTL_MS = 30_000;
const CACHE_MAX_ENTRIES = 500;
const cache = new Map<string, CacheEntry>();

function cacheGet(key: string): CacheEntry["payload"] | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  // refresh LRU position
  cache.delete(key);
  cache.set(key, hit);
  return hit.payload;
}

function cacheSet(key: string, payload: CacheEntry["payload"]) {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const first = cache.keys().next().value;
    if (first) cache.delete(first);
  }
  cache.set(key, { payload, expiresAt: Date.now() + CACHE_TTL_MS });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return errorResponse("server.misconfiguration", 500);

  let body: { professional_id?: unknown; page?: unknown; pageSize?: unknown };
  try { body = await req.json(); } catch { return errorResponse("http.invalidJson", 400); }

  const proId = typeof body.professional_id === "string" ? body.professional_id.trim() : "";
  if (!proId) return errorResponse("reviews.professionalRequired", 400);

  const page = Math.max(1, Number.isFinite(Number(body.page)) ? Number(body.page) : 1);
  const pageSize = Math.min(50, Math.max(1, Number.isFinite(Number(body.pageSize)) ? Number(body.pageSize) : 10));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Resolve tenant_id (multi-tenant cache key + sanity check).
  const { data: proRow, error: proErr } = await admin
    .from("professionals")
    .select("id, user_id")
    .eq("id", proId)
    .maybeSingle();
  if (proErr) return errorResponse("reviews.listFailed", 500, proErr.message);
  if (!proRow) return errorResponse("reviews.professionalNotFound", 404);

  const { data: profRow, error: profErr } = await admin
    .from("profiles")
    .select("tenant_id")
    .eq("id", (proRow as { user_id: string }).user_id)
    .maybeSingle();
  if (profErr) return errorResponse("reviews.listFailed", 500, profErr.message);
  const tenantId = (profRow as { tenant_id: string } | null)?.tenant_id ?? "unknown";

  const cacheKey = `${tenantId}:${proId}:${page}:${pageSize}`;
  const cached = cacheGet(cacheKey);
  if (cached) {
    return jsonResponse({ data: cached, error: null });
  }

  const { data, error, count } = await admin
    .from("professional_reviews")
    .select("id, rating, comment, created_at, client_user_id", { count: "exact" })
    .eq("professional_id", proId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) return errorResponse("reviews.listFailed", 500, error.message);

  const reviews = (data ?? []) as Array<{ id: string; rating: number; comment: string | null; created_at: string; client_user_id: string }>;
  const userIds = Array.from(new Set(reviews.map((r) => r.client_user_id).filter(Boolean)));

  let profilesMap = new Map<string, { full_name: string | null; avatar_url: string | null }>();
  if (userIds.length > 0) {
    const { data: profs, error: pErr } = await admin
      .from("profiles")
      .select("id, full_name, avatar_url")
      .in("id", userIds);
    if (pErr) return errorResponse("reviews.listFailed", 500, pErr.message);
    profilesMap = new Map((profs ?? []).map((p: { id: string; full_name: string | null; avatar_url: string | null }) => [p.id, { full_name: p.full_name, avatar_url: p.avatar_url }]));
  }

  const rows = reviews.map((r) => {
    const p = profilesMap.get(r.client_user_id);
    return {
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      created_at: r.created_at,
      author_name: p?.full_name ?? "Cliente",
      author_avatar: p?.avatar_url ?? null,
    };
  });

  const payload = { rows, total: count ?? 0 };
  cacheSet(cacheKey, payload);

  return jsonResponse({ data: payload, error: null });
});
