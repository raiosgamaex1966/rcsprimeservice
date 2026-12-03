import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/auth.ts";

// In-memory cache: categorias mudam raramente. TTL 5 minutos.
// O cache vive enquanto a instância da edge function estiver quente.
type CacheEntry = { data: unknown; expiresAt: number };
let cache: CacheEntry | null = null;
const TTL_MS = 5 * 60 * 1000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const now = Date.now();
  if (cache && cache.expiresAt > now) {
    return jsonResponse({ data: cache.data, error: null });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  const { data, error } = await admin
    .from("categories")
    .select("id, name, slug, icon, sort_order")
    .eq("active", true)
    .order("sort_order");
  if (error) return errorResponse("categories.listFailed", 500, error.message);

  const payload = { rows: data ?? [] };
  cache = { data: payload, expiresAt: now + TTL_MS };
  return jsonResponse({ data: payload, error: null });
});
