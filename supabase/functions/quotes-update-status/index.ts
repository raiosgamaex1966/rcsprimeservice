import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

const ALLOWED = new Set(["new", "contacted", "closed"]);

// Allowed forward transitions. Admins bypass these checks.
const TRANSITIONS: Record<string, Set<string>> = {
  new: new Set(["contacted", "closed"]),
  contacted: new Set(["closed"]),
  closed: new Set([]),
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  let body: { id?: string; status?: string };
  try { body = await req.json(); } catch { return errorResponse("invalid.json", 400); }

  const id = typeof body.id === "string" ? body.id : "";
  const status = typeof body.status === "string" ? body.status : "";
  if (!id) return errorResponse("quote.idRequired", 400);
  if (!ALLOWED.has(status)) return errorResponse("quote.statusInvalid", 400);

  // Authorization: professional owner, the client that opened the quote, or global admin.
  const { data: quote, error: qErr } = await auth.admin
    .from("service_quotes")
    .select("id, professional_id, client_user_id, status, professionals!inner(user_id)")
    .eq("id", id)
    .maybeSingle();

  if (qErr || !quote) return errorResponse("quote.notFound", 404);

  const proUserId = (quote as unknown as { professionals: { user_id: string } }).professionals.user_id;
  const clientUserId = (quote as { client_user_id: string | null }).client_user_id;
  const isOwner = proUserId === auth.userId;
  const isClient = clientUserId !== null && clientUserId === auth.userId;
  if (!isOwner && !isClient && !auth.isGlobalAdmin) return errorResponse("auth.forbidden", 403);

  // Clients can only close (cancel/conclude) their own quote — they cannot move it back to "new" or "contacted".
  if (isClient && !isOwner && !auth.isGlobalAdmin && status !== "closed") {
    return errorResponse("quote.clientCanOnlyClose", 403);
  }

  const currentStatus = (quote as { status: string }).status;

  // Validate transition (admins can override, no-op is allowed).
  if (!auth.isGlobalAdmin && status !== currentStatus) {
    const allowedNext = TRANSITIONS[currentStatus] ?? new Set<string>();
    if (!allowedNext.has(status)) {
      return errorResponse("quote.transitionInvalid", 400, `Cannot move from "${currentStatus}" to "${status}"`);
    }
  }

  const { data, error } = await auth.admin
    .from("service_quotes")
    .update({ status })
    .eq("id", id)
    .select("id, status")
    .single();

  if (error) return errorResponse("quote.updateFailed", 500, error.message);
  return jsonResponse({ data, error: null });
});
