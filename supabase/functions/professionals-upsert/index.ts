import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return errorResponse("http.invalidJson", 400); }

  const str = (v: unknown, max = 500) => {
    if (typeof v !== "string") return null;
    const t = v.trim();
    return t ? t.slice(0, max) : null;
  };

  const display_name = str(body.display_name, 120);
  if (!display_name) return errorResponse("professionals.nameRequired", 400);

  // Sanitiza URL de embed do Google Maps. Aceita o src de iframes oficiais
  // (google.com/maps/embed) ou um link compartilhável (maps.app.goo.gl /
  // google.com/maps). Rejeita qualquer outra origem.
  const sanitizeMapUrl = (v: unknown): string | null => {
    if (typeof v !== "string") return null;
    let raw = v.trim();
    if (!raw) return null;
    // Se vier o iframe completo, extrai o src
    const m = raw.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    if (m) raw = m[1];
    if (raw.length > 2000) return null;
    try {
      const u = new URL(raw);
      if (u.protocol !== "https:") return null;
      const host = u.hostname.toLowerCase();
      const allowed =
        host === "www.google.com" ||
        host === "google.com" ||
        host.endsWith(".google.com") ||
        host === "maps.app.goo.gl" ||
        host === "goo.gl";
      if (!allowed) return null;
      return u.toString();
    } catch {
      return null;
    }
  };

  let map_embed_url: string | null = null;
  if (body.map_embed_url !== undefined && body.map_embed_url !== null && body.map_embed_url !== "") {
    map_embed_url = sanitizeMapUrl(body.map_embed_url);
    if (!map_embed_url) return errorResponse("professionals.invalidMapUrl", 400, "URL de mapa inválida. Use o link de incorporação do Google Maps.");
  }

  const payload = {
    user_id: auth.userId,
    display_name,
    headline: str(body.headline, 200),
    bio: str(body.bio, 4000),
    category_id: typeof body.category_id === "string" ? body.category_id : null,
    city: str(body.city, 120),
    state: typeof body.state === "string" ? body.state.toUpperCase().slice(0, 2) : null,
    whatsapp: str(body.whatsapp, 30),
    avatar_url: str(body.avatar_url, 500),
    years_experience: typeof body.years_experience === "number" && body.years_experience >= 0 ? Math.min(80, Math.floor(body.years_experience)) : null,
    accepting_clients: typeof body.accepting_clients === "boolean" ? body.accepting_clients : true,
    is_online: typeof body.is_online === "boolean" ? body.is_online : false,
    map_embed_url,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await auth.admin
    .from("professionals")
    .upsert(payload, { onConflict: "user_id" })
    .select("*")
    .single();

  if (error) {
    console.error("professionals-upsert", error);
    return errorResponse("professionals.saveFailed", 500, error.message);
  }

  // sync profile.kind to professional
  await auth.admin.from("profiles").update({ kind: "professional", full_name: display_name }).eq("id", auth.userId);

  return jsonResponse({ data, error: null });
});
