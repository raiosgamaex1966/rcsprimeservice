// List platform users — global admins only — with pagination.
//
// Request body (all optional):
//   { search?: string|null, page?: number, pageSize?: number }
//
// Response shape (envelope):
//   { data: { rows: User[], total: number, page: number, pageSize: number }, error: null }
//
// Defaults: page=1, pageSize=20. Caps: pageSize ∈ [1, 100], page ≥ 1.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  const i = Math.floor(n);
  return Math.min(Math.max(i, min), max);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405, "Method not allowed");

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  if (!auth.isGlobalAdmin) {
    return errorResponse("auth.requiresGlobalAdmin", 403, "Forbidden: requires global admin");
  }

  let body: { search?: string | null; page?: number; pageSize?: number } = {};
  try {
    body = await req.json().catch(() => ({}));
  } catch {
    body = {};
  }

  const page = clampInt(body.page, 1, 100_000, 1);
  const pageSize = clampInt(body.pageSize, 1, MAX_PAGE_SIZE, DEFAULT_PAGE_SIZE);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const search =
    typeof body.search === "string" && body.search.trim()
      ? body.search.trim().slice(0, 100)
      : null;

  // Pull the requested page of profiles + their tenant.
  let q = auth.admin
    .from("profiles")
    .select(
      "id, email, full_name, avatar_url, created_at, deactivated_at, tenant_id, tenants(name)",
      { count: "exact" },
    )
    .order("created_at", { ascending: true })
    .range(from, to);

  if (search) {
    // Case-insensitive search across name and email.
    q = q.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`);
  }

  const { data: profiles, error: profilesErr, count } = await q;

  if (profilesErr) {
    console.error("users-list profiles error", profilesErr);
    return errorResponse("users.loadFailed", 500, "Failed to load users");
  }

  // Fetch global admin role rows in one query (small set, fine to load all).
  const { data: adminRoles, error: rolesErr } = await auth.admin
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin")
    .is("tenant_id", null);

  if (rolesErr) {
    console.error("users-list roles error", rolesErr);
    return errorResponse("users.loadRolesFailed", 500, "Failed to load roles");
  }

  const adminSet = new Set((adminRoles ?? []).map((r) => r.user_id));

  const users = (profiles ?? []).map((p) => ({
    id: p.id,
    email: p.email,
    full_name: p.full_name,
    avatar_url: (p as { avatar_url: string | null }).avatar_url ?? null,
    created_at: p.created_at,
    deactivated_at: (p as { deactivated_at: string | null }).deactivated_at ?? null,
    tenant_id: p.tenant_id,
    tenant_name: (p as { tenants?: { name?: string } | null }).tenants?.name ?? null,
    is_global_admin: adminSet.has(p.id),
    is_self: p.id === auth.userId,
  }));

  return jsonResponse({
    data: {
      rows: users,
      total: count ?? 0,
      page,
      pageSize,
    },
    error: null,
  });
});
