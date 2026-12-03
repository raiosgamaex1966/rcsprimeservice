// Fetch a single quote (status + basic fields). Used to revalidate after optimistic updates.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  let body: { id?: string } = {};
  try { body = await req.json(); } catch { /* ignore */ }
  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return errorResponse("quote.idRequired", 400);

  const { data, error } = await auth.admin
    .from("service_quotes")
    .select("id, professional_id, client_user_id, status, professionals!inner(user_id)")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return errorResponse("quote.notFound", 404);

  const proUserId = (data as unknown as { professionals: { user_id: string } }).professionals.user_id;
  const clientUserId = (data as { client_user_id: string | null }).client_user_id;
  const allowed = proUserId === auth.userId || clientUserId === auth.userId || auth.isGlobalAdmin;
  if (!allowed) return errorResponse("auth.forbidden", 403);

  return jsonResponse({ data: { id: data.id, status: data.status }, error: null });
});
