// Public, unauthenticated endpoint — last line of defense before signUp().
// Re-validates password rules, checks the human-check captcha answer, and
// enforces the global "registration enabled" flag from app_settings.
// Client-side validation is for UX; this is the trust boundary.
//
// Body: { password: string, captcha: { a: number, b: number, answer: number } }
// Response: { data: { valid: true } | null, error: string | null }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function errorResponse(code: string, status = 400, message?: string, details?: Record<string, unknown>) {
  return jsonResponse(
    { data: null, error: { code, message: message ?? code, ...(details ? { details } : {}) } },
    status,
  );
}

// Mirror of src/lib/password.ts — kept inline to avoid cross-runtime imports.
const PASSWORD_RULES: { id: string; test: (p: string) => boolean }[] = [
  { id: "length", test: (p) => p.length >= 8 },
  { id: "uppercase", test: (p) => /[A-Z]/.test(p) },
  { id: "lowercase", test: (p) => /[a-z]/.test(p) },
  { id: "number", test: (p) => /[0-9]/.test(p) },
  { id: "special", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405, "Method not allowed");

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
  if (SUPABASE_URL && ANON_KEY) {
    try {
      const anon = createClient(SUPABASE_URL, ANON_KEY);
      const { data: open, error: openErr } = await anon.rpc("is_registration_open");
      if (!openErr && open === false) {
        return errorResponse(
          "auth.registrationDisabled",
          403,
          "O cadastro de novas contas está temporariamente desabilitado.",
        );
      }
    } catch {
      console.warn("registration gate check failed; allowing signup");
    }
  }

  let body: {
    password?: unknown;
    captcha?: { a?: unknown; b?: unknown; answer?: unknown } | null;
  };
  try {
    body = await req.json();
  } catch {
    return errorResponse("http.invalidJson", 400, "Invalid JSON body");
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (password.length === 0) return errorResponse("auth.passwordRequired", 400, "Senha obrigatória");
  if (password.length > 256) return errorResponse("auth.passwordTooLong", 400, "Senha muito longa");

  const failed = PASSWORD_RULES.filter((r) => !r.test(password)).map((r) => r.id);
  if (failed.length > 0) {
    return errorResponse("auth.passwordRequirements", 400, "Senha não atende aos requisitos", { failed });
  }

  const c = body.captcha ?? {};
  const a = typeof c.a === "number" ? c.a : NaN;
  const b = typeof c.b === "number" ? c.b : NaN;
  const answer = typeof c.answer === "number" ? c.answer : NaN;

  if (
    !Number.isFinite(a) ||
    !Number.isFinite(b) ||
    !Number.isFinite(answer) ||
    a < 0 ||
    a > 99 ||
    b < 0 ||
    b > 99
  ) {
    return errorResponse("auth.captchaInvalid", 400, "Desafio anti-robô inválido");
  }
  if (answer !== a + b) {
    return errorResponse("auth.captchaWrong", 400, "Resposta do desafio incorreta.");
  }

  return jsonResponse({ data: { valid: true }, error: null });
});
