import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  const { data, error } = await auth.admin
    .from("professionals")
    .select("id, user_id, display_name, headline, bio, city, state, whatsapp, avatar_url, years_experience, is_featured, is_online, accepting_clients, rating_avg, rating_count, category_id, map_embed_url, categories(id, name, slug, icon)")
    .eq("user_id", auth.userId)
    .maybeSingle();

  if (error) return errorResponse("professionals.loadFailed", 500, error.message);
  return jsonResponse({ data, error: null });
});
