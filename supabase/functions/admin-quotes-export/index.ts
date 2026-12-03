// Admin: export filtered service quotes as CSV. Mirrors filters of admin-quotes-list.
import { corsHeaders, errorResponse, requireAuth } from "../_shared/auth.ts";

function csvEscape(value: unknown): string {
  if (value == null) return "";
  const s = String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;
  if (!auth.isGlobalAdmin) return errorResponse("auth.forbidden", 403);

  let body: { city?: string; status?: string } = {};
  try { body = await req.json(); } catch { /* ignore */ }

  let q = auth.admin
    .from("service_quotes")
    .select(
      "id, client_name, client_email, client_phone, message, status, created_at, professionals!inner(display_name, city, state)",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .limit(5000);

  if (body.city?.trim()) q = q.ilike("professionals.city", `%${body.city.trim()}%`);
  if (body.status && body.status !== "all") q = q.eq("status", body.status);

  const { data, error, count } = await q;
  if (error) return errorResponse("admin.quotes.exportFailed", 500, error.message);

  const headers = [
    "id", "criado_em", "status", "cliente", "email", "telefone",
    "profissional", "cidade", "uf", "mensagem",
  ];
  const lines = [headers.join(",")];
  for (const r of data ?? []) {
    const pro = (r as { professionals?: { display_name?: string; city?: string | null; state?: string | null } | null }).professionals;
    lines.push([
      csvEscape(r.id),
      csvEscape(r.created_at),
      csvEscape(r.status),
      csvEscape(r.client_name),
      csvEscape(r.client_email),
      csvEscape(r.client_phone),
      csvEscape(pro?.display_name ?? ""),
      csvEscape(pro?.city ?? ""),
      csvEscape(pro?.state ?? ""),
      csvEscape(r.message),
    ].join(","));
  }

  const exported = data?.length ?? 0;
  const total = count ?? exported;

  // BOM for Excel UTF-8 friendliness.
  const csv = "\uFEFF" + lines.join("\n");
  return new Response(csv, {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pedidos-${new Date().toISOString().slice(0, 10)}.csv"`,
      "X-Export-Count": String(exported),
      "X-Export-Total": String(total),
      "Access-Control-Expose-Headers": "X-Export-Count, X-Export-Total, Content-Disposition",
    },
  });
});
