import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  const { data, error } = await ctx.admin
    .from("customers")
    .select("*")
    .eq("user_id", ctx.userId)
    .eq("tenant_id", ctx.tenantId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return errorResponse("customer.loadFailed", 500, error.message);
  return jsonResponse({ data, error: null });
});
