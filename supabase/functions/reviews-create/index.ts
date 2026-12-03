import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  let body: { quote_id?: unknown; rating?: unknown; comment?: unknown };
  try { body = await req.json(); } catch { return errorResponse("http.invalidJson", 400, "Invalid JSON body"); }

  const quoteId = typeof body.quote_id === "string" ? body.quote_id.trim() : "";
  const rating = typeof body.rating === "number" ? Math.trunc(body.rating) : NaN;
  const commentRaw = typeof body.comment === "string" ? body.comment.trim() : "";
  const comment = commentRaw.length > 0 ? commentRaw : null;

  if (!quoteId) return errorResponse("reviews.quoteRequired", 400, "quote_id is required");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return errorResponse("reviews.ratingInvalid", 400, "rating must be an integer between 1 and 5");
  }
  if (comment && comment.length > 1000) {
    return errorResponse("reviews.commentTooLong", 400, "comment max length is 1000");
  }

  // Load quote, ensure client owns it and it is closed.
  const { data: quote, error: qErr } = await auth.admin
    .from("service_quotes")
    .select("id, professional_id, client_user_id, status")
    .eq("id", quoteId)
    .maybeSingle();

  if (qErr) return errorResponse("reviews.loadQuoteFailed", 500, qErr.message);
  if (!quote) return errorResponse("reviews.quoteNotFound", 404, "Quote not found");

  const q = quote as { id: string; professional_id: string; client_user_id: string | null; status: string };
  if (q.client_user_id !== auth.userId) return errorResponse("auth.forbidden", 403, "Not your quote");
  if (q.status !== "closed") return errorResponse("reviews.quoteNotClosed", 400, "Quote must be closed before reviewing");

  // Prevent duplicate
  const { data: existing } = await auth.admin
    .from("professional_reviews")
    .select("id")
    .eq("quote_id", quoteId)
    .maybeSingle();
  if (existing) return errorResponse("reviews.alreadyExists", 409, "Review already exists for this quote");

  const { data, error } = await auth.admin
    .from("professional_reviews")
    .insert({
      professional_id: q.professional_id,
      quote_id: quoteId,
      client_user_id: auth.userId,
      rating,
      comment,
    })
    .select("id, rating, comment, created_at")
    .single();

  if (error) {
    console.error("reviews-create error", error);
    return errorResponse("reviews.createFailed", 500, error.message);
  }

  return jsonResponse({ data, error: null }, 201);
});
