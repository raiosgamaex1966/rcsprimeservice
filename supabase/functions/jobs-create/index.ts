import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

const ALLOWED_TYPES = new Set(["service", "freelance", "employment"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return errorResponse("http.invalidJson", 400); }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const job_type = typeof body.job_type === "string" && ALLOWED_TYPES.has(body.job_type) ? body.job_type : "service";

  if (!title || title.length > 200) return errorResponse("jobs.titleRequired", 400);
  if (!description || description.length > 4000) return errorResponse("jobs.descriptionRequired", 400);

  const { data, error } = await auth.admin
    .from("jobs")
    .insert({
      created_by: auth.userId,
      title,
      description,
      job_type,
      category_id: typeof body.category_id === "string" ? body.category_id : null,
      city: typeof body.city === "string" ? body.city.trim().slice(0, 120) : null,
      state: typeof body.state === "string" ? body.state.toUpperCase().slice(0, 2) : null,
      contact_whatsapp: typeof body.contact_whatsapp === "string" ? body.contact_whatsapp.trim().slice(0, 30) : null,
      contact_email: typeof body.contact_email === "string" ? body.contact_email.trim().slice(0, 200) : null,
    })
    .select("*")
    .single();

  if (error) {
    console.error("jobs-create", error);
    return errorResponse("jobs.createFailed", 500, error.message);
  }
  return jsonResponse({ data, error: null }, 201);
});
