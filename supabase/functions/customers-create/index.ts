import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

function isValidCPF(cpf: string): boolean {
  const c = cpf.replace(/\D/g, "");
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const calc = (slice: number) => {
    let sum = 0;
    for (let i = 0; i < slice; i++) sum += parseInt(c[i]) * (slice + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === parseInt(c[9]) && calc(10) === parseInt(c[10]);
}

function isEmail(s: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("invalid.json", 400);
  }

  const get = (k: string) => (typeof body[k] === "string" ? (body[k] as string).trim() : "");

  const fullName = get("full_name");
  const cpf = get("cpf").replace(/\D/g, "");
  const email = get("email").toLowerCase();
  const phone = get("phone").replace(/\D/g, "");
  const birthDate = typeof body.birth_date === "string" && body.birth_date ? body.birth_date : null;
  const cep = get("cep").replace(/\D/g, "");
  const state = get("state").toUpperCase();
  const city = get("city");
  const neighborhood = get("neighborhood");
  const street = get("street");
  const number = get("number");
  const complement = get("complement") || null;

  if (fullName.length < 3 || fullName.length > 120) return errorResponse("customer.nameInvalid", 400);
  if (!isValidCPF(cpf)) return errorResponse("customer.cpfInvalid", 400);
  if (!isEmail(email)) return errorResponse("customer.emailInvalid", 400);
  if (phone.length < 10 || phone.length > 11) return errorResponse("customer.phoneInvalid", 400);
  if (cep.length !== 8) return errorResponse("customer.cepInvalid", 400);
  if (state.length !== 2) return errorResponse("customer.stateInvalid", 400);
  if (!city) return errorResponse("customer.cityRequired", 400);
  if (!neighborhood) return errorResponse("customer.neighborhoodRequired", 400);
  if (!street) return errorResponse("customer.streetRequired", 400);
  if (!number) return errorResponse("customer.numberRequired", 400);

  const payload = {
    tenant_id: ctx.tenantId,
    user_id: ctx.userId,
    full_name: fullName,
    cpf,
    email,
    phone,
    birth_date: birthDate,
    cep,
    state,
    city,
    neighborhood,
    street,
    number,
    complement,
  };

  // upsert by (tenant_id, cpf)
  const { data: existing } = await ctx.admin
    .from("customers")
    .select("id, user_id")
    .eq("tenant_id", ctx.tenantId)
    .eq("cpf", cpf)
    .maybeSingle();

  let result;
  if (existing) {
    if (existing.user_id !== ctx.userId && !ctx.isGlobalAdmin) {
      return errorResponse("customer.cpfTaken", 409);
    }
    const { data, error } = await ctx.admin
      .from("customers")
      .update(payload)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) return errorResponse("customer.saveFailed", 500, error.message);
    result = data;
  } else {
    const { data, error } = await ctx.admin
      .from("customers")
      .insert(payload)
      .select("*")
      .single();
    if (error) return errorResponse("customer.saveFailed", 500, error.message);
    result = data;
  }

  return jsonResponse({ data: result, error: null });
});
