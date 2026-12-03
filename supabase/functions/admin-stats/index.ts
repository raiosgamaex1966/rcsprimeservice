// Global platform metrics — restricted to global admins.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST" && req.method !== "GET") {
    return errorResponse("http.methodNotAllowed", 405, "Method not allowed");
  }

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  if (!auth.isGlobalAdmin) {
    return errorResponse("auth.requiresGlobalAdmin", 403, "Forbidden: requires global admin");
  }

  try {
    // Run all aggregate queries in parallel using head+exact count for efficiency.
    const [
      tenantsRes,
      usersActiveRes,
      usersDeactivatedRes,
      itemsTotalRes,
      itemsActiveRes,
      itemsArchivedRes,
      adminsRes,
    ] = await Promise.all([
      auth.admin.from("tenants").select("*", { count: "exact", head: true }),
      auth.admin
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .is("deactivated_at", null),
      auth.admin
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .not("deactivated_at", "is", null),
      auth.admin.from("items").select("*", { count: "exact", head: true }),
      auth.admin
        .from("items")
        .select("*", { count: "exact", head: true })
        .eq("status", "active"),
      auth.admin
        .from("items")
        .select("*", { count: "exact", head: true })
        .eq("status", "archived"),
      auth.admin
        .from("user_roles")
        .select("*", { count: "exact", head: true })
        .eq("role", "admin")
        .is("tenant_id", null),
    ]);

    const errors = [
      tenantsRes.error,
      usersActiveRes.error,
      usersDeactivatedRes.error,
      itemsTotalRes.error,
      itemsActiveRes.error,
      itemsArchivedRes.error,
      adminsRes.error,
    ].filter(Boolean);

    if (errors.length > 0) {
      console.error("admin-stats errors", errors);
      return errorResponse("admin.statsFailed", 500, "Failed to load global metrics");
    }

    return jsonResponse({
      data: {
        totalTenants: tenantsRes.count ?? 0,
        totalUsersActive: usersActiveRes.count ?? 0,
        totalUsersDeactivated: usersDeactivatedRes.count ?? 0,
        totalItems: itemsTotalRes.count ?? 0,
        itemsActive: itemsActiveRes.count ?? 0,
        itemsArchived: itemsArchivedRes.count ?? 0,
        globalAdmins: adminsRes.count ?? 0,
      },
      error: null,
    });
  } catch (err) {
    console.error("admin-stats unexpected", err);
    return errorResponse("errors.unexpected", 500, "Unexpected error");
  }
});
