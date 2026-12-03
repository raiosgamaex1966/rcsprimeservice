import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders, errorResponse, jsonResponse } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return errorResponse("http.invalidJson", 400); }

  const professional_id = typeof body.professional_id === "string" ? body.professional_id : "";
  const client_name = typeof body.client_name === "string" ? body.client_name.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const client_email = typeof body.client_email === "string" ? body.client_email.trim().slice(0, 200) : null;
  const client_phone = typeof body.client_phone === "string" ? body.client_phone.trim().slice(0, 30) : null;
  // Honeypot anti-bot: clientes reais deixam vazio.
  const honeypot = typeof body.website === "string" ? body.website.trim() : "";
  if (honeypot) {
    return jsonResponse({ data: { id: crypto.randomUUID(), created_at: new Date().toISOString() }, error: null }, 201);
  }

  if (!professional_id) return errorResponse("quotes.professionalRequired", 400);
  if (client_name.length < 2 || client_name.length > 120) return errorResponse("quotes.nameInvalid", 400);
  if (message.length < 5 || message.length > 2000) return errorResponse("quotes.messageInvalid", 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Rate limit leve: evita spam repetido para o mesmo profissional em janela de 5 min.
  const fiveMinAgo = new Date(Date.now() - 5 * 60_000).toISOString();
  let dupQ = admin
    .from("service_quotes")
    .select("id")
    .eq("professional_id", professional_id)
    .gte("created_at", fiveMinAgo)
    .limit(1);
  if (client_phone) {
    dupQ = dupQ.eq("client_phone", client_phone);
  } else if (client_email) {
    dupQ = dupQ.eq("client_email", client_email);
  } else {
    dupQ = dupQ.eq("message", message);
  }
  const { data: recentDup } = await dupQ;
  if (recentDup && recentDup.length > 0) {
    return errorResponse("quotes.rateLimited", 429, "Aguarde alguns minutos antes de enviar outro pedido igual.");
  }

  // Optional: capture authenticated client_user_id if present
  let client_user_id: string | null = null;
  const authHeader = req.headers.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: u } = await userClient.auth.getUser();
    client_user_id = u?.user?.id ?? null;
  }

  const { data, error } = await admin
    .from("service_quotes")
    .insert({ professional_id, client_user_id, client_name, client_email, client_phone, message, status: "new" })
    .select("id, created_at")
    .single();

  if (error) {
    console.error("quotes-create", error);
    return errorResponse("quotes.createFailed", 500, error.message);
  }
  return jsonResponse({ data, error: null }, 201);
});
