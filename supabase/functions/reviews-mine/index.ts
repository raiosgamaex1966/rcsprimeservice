import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

// Returns the authenticated client's review for a given quote (if exists).
// Used by the UI to keep the rating button state consistent across pages.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  let body: { quote_id?: unknown };
  try { body = await req.json(); } catch { return errorResponse("http.invalidJson", 400); }
  const quoteId = typeof body.quote_id === "string" ? body.quote_id.trim() : "";
  if (!quoteId) return errorResponse("reviews.quoteRequired", 400);

  const { data, error } = await auth.admin
    .from("professional_reviews")
    .select("id, rating, comment, created_at, client_user_id, professional_id, quote_id")
    .eq("quote_id", quoteId)
    .eq("client_user_id", auth.userId)
    .maybeSingle();

  if (error) return errorResponse("reviews.loadFailed", 500, error.message);
  if (!data) return jsonResponse({ data: null, error: null });

  const row = data as {
    id: string;
    rating: number;
    comment: string | null;
    created_at: string;
    professional_id: string;
    quote_id: string;
  };

  return jsonResponse({
    data: {
      id: row.id,
      rating: row.rating,
      comment: row.comment,
      created_at: row.created_at,
      professional_id: row.professional_id,
      quote_id: row.quote_id,
    },
    error: null,
  });
});
