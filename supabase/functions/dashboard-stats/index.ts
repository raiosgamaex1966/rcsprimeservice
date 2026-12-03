import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST" && req.method !== "GET") return errorResponse("http.methodNotAllowed", 405, "Method not allowed");

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [totalRes, activeRes, recentRes, archivedRes] = await Promise.all([
    auth.admin.from("items").select("*", { count: "exact", head: true }).eq("tenant_id", auth.tenantId),
    auth.admin.from("items").select("*", { count: "exact", head: true }).eq("tenant_id", auth.tenantId).eq("status", "active"),
    auth.admin.from("items").select("*", { count: "exact", head: true }).eq("tenant_id", auth.tenantId).gte("created_at", sevenDaysAgo),
    auth.admin.from("items").select("*", { count: "exact", head: true }).eq("tenant_id", auth.tenantId).eq("status", "archived"),
  ]);

  if (totalRes.error || activeRes.error || recentRes.error || archivedRes.error) {
    console.error("dashboard-stats error", { totalRes, activeRes, recentRes, archivedRes });
    return errorResponse("dashboard.statsFailed", 500, "Failed to load stats");
  }

  return jsonResponse({
    data: {
      total: totalRes.count ?? 0,
      active: activeRes.count ?? 0,
      archived: archivedRes.count ?? 0,
      last7Days: recentRes.count ?? 0,
    },
    error: null,
  });
});
