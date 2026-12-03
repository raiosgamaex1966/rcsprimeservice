// Deactivate or hard-delete a user account — global admins only.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

type Action = "deactivate" | "reactivate" | "delete";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405, "Method not allowed");

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  if (!auth.isGlobalAdmin) {
    return errorResponse("auth.requiresGlobalAdmin", 403, "Forbidden: requires global admin");
  }

  let body: { userId?: string; action?: Action; confirm?: boolean; reason?: string };
  try {
    body = await req.json();
  } catch {
    return errorResponse("http.invalidJson", 400, "Invalid JSON body");
  }

  const { userId, action, confirm } = body;
  const reasonRaw = typeof body.reason === "string" ? body.reason.trim() : "";
  const reason = reasonRaw.length > 0 ? reasonRaw.slice(0, 500) : null;

  if (!userId || typeof userId !== "string") {
    return errorResponse("users.userIdRequired", 400, "userId is required");
  }
  if (action !== "deactivate" && action !== "reactivate" && action !== "delete") {
    return errorResponse("users.invalidAction", 400, "Invalid action");
  }
  if (confirm !== true) {
    return errorResponse("users.confirmRequired", 400, "Confirmation required");
  }
  if (userId === auth.userId) {
    return errorResponse(
      "users.cannotActOnSelf",
      400,
      "You cannot perform this action on your own account",
    );
  }

  // Load target user
  const { data: target, error: targetErr } = await auth.admin
    .from("profiles")
    .select("id, email, deactivated_at")
    .eq("id", userId)
    .maybeSingle();

  if (targetErr) {
    console.error("users-deactivate load profile error", targetErr);
    return errorResponse("users.loadTargetFailed", 500, "Failed to load target user");
  }
  if (!target) return errorResponse("users.notFound", 404, "User not found");

  // Check if target is a global admin (and how many remain)
  const { data: targetAdminRole } = await auth.admin
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("role", "admin")
    .is("tenant_id", null)
    .maybeSingle();

  const targetIsGlobalAdmin = !!targetAdminRole;

  if (targetIsGlobalAdmin && (action === "deactivate" || action === "delete")) {
    // Count active global admins (deactivated ones don't count)
    const { data: activeAdmins, error: cntErr } = await auth.admin
      .from("user_roles")
      .select("user_id, profiles!inner(deactivated_at)")
      .eq("role", "admin")
      .is("tenant_id", null)
      .is("profiles.deactivated_at", null);

    if (cntErr) {
      console.error("users-deactivate count admins error", cntErr);
      return errorResponse("users.adminCountFailed", 500, "Failed to verify admin count");
    }
    if ((activeAdmins?.length ?? 0) <= 1) {
      return errorResponse(
        "users.cannotRemoveLastActiveAdmin",
        400,
        "Cannot remove the last active global admin",
      );
    }
  }

  if (action === "deactivate") {
    if (target.deactivated_at) {
      return errorResponse("users.alreadyDeactivated", 400, "User is already deactivated");
    }
    const { error: upErr } = await auth.admin
      .from("profiles")
      .update({
        deactivated_at: new Date().toISOString(),
        deactivation_reason: reason,
      })
      .eq("id", userId);
    if (upErr) {
      console.error("users-deactivate update error", upErr);
      return errorResponse("users.deactivateFailed", 500, "Failed to deactivate user");
    }
    // Best-effort: revoke all active sessions
    const { error: signOutErr } = await auth.admin.auth.admin.signOut(userId, "global");
    if (signOutErr) {
      console.warn("users-deactivate signOut warning", signOutErr);
    }
    return jsonResponse({
      data: { userId, action, status: "deactivated" },
      error: null,
    });
  }

  if (action === "reactivate") {
    if (!target.deactivated_at) {
      return errorResponse("users.alreadyActive", 400, "User is already active");
    }
    const { error: upErr } = await auth.admin
      .from("profiles")
      .update({ deactivated_at: null, deactivation_reason: null })
      .eq("id", userId);
    if (upErr) {
      console.error("users-deactivate reactivate error", upErr);
      return errorResponse("users.reactivateFailed", 500, "Failed to reactivate user");
    }
    return jsonResponse({
      data: { userId, action, status: "active" },
      error: null,
    });
  }

  // action === "delete" — permanent
  const { error: delErr } = await auth.admin.auth.admin.deleteUser(userId);
  if (delErr) {
    console.error("users-deactivate delete error", delErr);
    return errorResponse(
      "users.deleteFailed",
      500,
      "Failed to delete user",
    );
  }

  return jsonResponse({
    data: { userId, action, status: "deleted" },
    error: null,
  });
});
