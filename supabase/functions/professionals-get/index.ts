import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  let body: { id?: string } = {};
  try { body = await req.json(); } catch { return errorResponse("http.invalidJson", 400); }

  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return errorResponse("professionals.idRequired", 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const { data, error } = await admin
    .from("professionals")
    .select("id, user_id, display_name, headline, bio, city, state, whatsapp, avatar_url, years_experience, is_featured, is_online, accepting_clients, rating_avg, rating_count, category_id, map_embed_url, created_at, categories(id, name, slug, icon)")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return errorResponse("professionals.notFound", 404);
  return jsonResponse({ data, error: null });
});
