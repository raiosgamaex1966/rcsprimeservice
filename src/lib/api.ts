// Thin RPC-style wrapper around supabase.functions.invoke().
// All sensitive operations go through Edge Functions — never supabase.from() on the client.
//
// Backend padroniza erros como objeto { code, message?, details? }.
// Esse wrapper extrai esses campos para que a UI possa traduzir o `code`
// via i18n (ver src/lib/errors.ts). Mantém retrocompatibilidade quando
// `error` ainda vem como string crua.
import { supabase } from "@/integrations/supabase/client";

const AUTH_ERROR_CODES = new Set(["auth.invalidToken", "auth.missingToken"]);
let handlingAuthExpiry = false;

async function handleAuthExpiry() {
  if (handlingAuthExpiry) return;
  handlingAuthExpiry = true;
  try { await supabase.auth.signOut(); } catch { /* ignore */ }
  if (typeof window !== "undefined") {
    const path = window.location.pathname;
    // Evita redirecionamento desnecessário em páginas públicas/auth
    const skip = ["/login", "/signup", "/reset-password", "/account-deactivated"];
    if (!skip.some((p) => path.startsWith(p))) {
      window.location.replace("/login");
    }
  }
  // Reseta flag depois para permitir nova tentativa em fluxos legítimos
  setTimeout(() => { handlingAuthExpiry = false; }, 1000);
}

export type FnErrorPayload = {
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
};

export type FnResponse<T> = {
  data: T | null;
  error: string | null;
  errorPayload?: FnErrorPayload | null;
};

function normalizeError(raw: unknown, fallbackMsg = "Request failed"): {
  message: string;
  payload: FnErrorPayload;
} {
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const code = typeof obj.code === "string" && obj.code ? obj.code : "errors.unknown";
    const message =
      typeof obj.message === "string" && obj.message ? obj.message : fallbackMsg;
    const details =
      obj.details && typeof obj.details === "object"
        ? (obj.details as Record<string, unknown>)
        : null;
    return { message, payload: { code, message, details } };
  }
  if (typeof raw === "string" && raw) {
    return {
      message: raw,
      payload: { code: "errors.legacy", message: raw, details: { raw } },
    };
  }
  return {
    message: fallbackMsg,
    payload: { code: "errors.unknown", message: fallbackMsg },
  };
}

export async function callFn<T>(
  name: string,
  body?: Record<string, unknown>,
): Promise<FnResponse<T>> {
  const { data, error } = await supabase.functions.invoke<FnResponse<T>>(name, {
    body: body ?? {},
  });

  if (error) {
    // supabase.functions.invoke surfaces non-2xx as error; try to read the JSON payload it carries
    const payloadRaw = (error as unknown as { context?: { body?: string } })?.context
      ?.body;
    let parsedErr: unknown = error.message || "Request failed";
    if (payloadRaw) {
      try {
        const parsed = JSON.parse(payloadRaw);
        if (parsed?.error !== undefined) parsedErr = parsed.error;
      } catch {
        /* ignore */
      }
    }
    const norm = normalizeError(parsedErr, error.message || "Request failed");
    if (AUTH_ERROR_CODES.has(norm.payload.code)) {
      void handleAuthExpiry();
    }
    return { data: null, error: norm.message, errorPayload: norm.payload };
  }

  if (!data) {
    return {
      data: null,
      error: "Empty response",
      errorPayload: { code: "errors.emptyResponse", message: "Empty response" },
    };
  }

  // Sucesso direto.
  if (data.error == null) return { ...data, errorPayload: null };

  // Backend retornou 2xx mas com error preenchido (ex.: validações soft).
  const norm = normalizeError(data.error);
  return { ...data, error: norm.message, errorPayload: norm.payload };
}
