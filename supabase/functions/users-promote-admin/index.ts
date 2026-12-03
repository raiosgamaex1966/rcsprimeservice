// Promote (or demote) a user to/from global admin.
// Only an existing global admin may call this.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405, "Method not allowed");

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  // Authorization: caller MUST be a global admin
  const { data: isAdminData, error: isAdminErr } = await auth.admin.rpc("is_global_admin", {
    _user_id: auth.userId,
  });
  if (isAdminErr) {
    console.error("is_global_admin rpc error", isAdminErr);
    return errorResponse("auth.checkFailed", 500, "Authorization check failed");
  }
  if (!isAdminData) {
    return errorResponse("auth.requiresGlobalAdmin", 403, "Forbidden: requires global admin");
  }

  // Validate input
  let body: { userId?: unknown; action?: unknown };
  try {
    body = await req.json();
  } catch {
    return errorResponse("http.invalidJson", 400, "Invalid JSON body");
  }

  const targetUserId = typeof body.userId === "string" ? body.userId : "";
  const action = typeof body.action === "string" ? body.action : "promote";

  if (!UUID_RE.test(targetUserId))
    return errorResponse("users.invalidUserId", 400, "Invalid userId");
  if (action !== "promote" && action !== "demote") {
    return errorResponse(
      "users.invalidAction",
      400,
      "action must be 'promote' or 'demote'",
    );
  }

  // Verify the target user actually exists in profiles
  const { data: targetProfile, error: profileErr } = await auth.admin
    .from("profiles")
    .select("id, email")
    .eq("id", targetUserId)
    .maybeSingle();

  if (profileErr) {
    console.error("profile lookup error", profileErr);
    return errorResponse("users.verifyFailed", 500, "Failed to verify user");
  }
  if (!targetProfile)
    return errorResponse("users.notFound", 404, "User not found");

  if (action === "promote") {
    // Idempotent insert via unique partial index
    const { error: insertErr } = await auth.admin.from("user_roles").insert({
      user_id: targetUserId,
      tenant_id: null,
      role: "admin",
    });
    // If already admin, the unique index throws — treat as success
    if (insertErr && !/duplicate key|unique/i.test(insertErr.message)) {
      console.error("promote insert error", insertErr);
      return errorResponse("users.promoteFailed", 500, "Failed to promote user");
    }
    return jsonResponse({
      data: { userId: targetUserId, email: targetProfile.email, role: "admin", promoted: true },
      error: null,
    });
  }

  // Demote: prevent removing the last admin (or self-lockout)
  if (targetUserId === auth.userId) {
    return errorResponse("users.cannotDemoteSelf", 400, "You cannot demote yourself");
  }

  const { count: adminCount, error: countErr } = await auth.admin
    .from("user_roles")
    .select("*", { count: "exact", head: true })
    .eq("role", "admin")
    .is("tenant_id", null);

  if (countErr) {
    console.error("admin count error", countErr);
    return errorResponse("users.adminCountFailed", 500, "Failed to validate admin count");
  }
  if ((adminCount ?? 0) <= 1) {
    return errorResponse(
      "users.cannotRemoveLastAdmin",
      400,
      "Cannot remove the last global admin",
    );
  }

  const { error: delErr } = await auth.admin
    .from("user_roles")
    .delete()
    .eq("user_id", targetUserId)
    .eq("role", "admin")
    .is("tenant_id", null);

  if (delErr) {
    console.error("demote error", delErr);
    return errorResponse("users.demoteFailed", 500, "Failed to demote user");
  }

  return jsonResponse({
    data: { userId: targetUserId, email: targetProfile.email, demoted: true },
    error: null,
  });
});
