// Tradução centralizada de erros vindos das Edge Functions.
//
// Backend retorna { code: "items.titleRequired", message: "..." }. O frontend
// usa o `code` para procurar uma chave em `errors.<code>` no i18n. Se o code
// não existir, caímos para a `message` do backend; se não houver message,
// usamos um fallback genérico.

import i18n from "@/i18n";
import type { FnErrorPayload } from "@/lib/api";

const FALLBACK_KEY = "errors.unknown";

/**
 * Mapeia mensagens cruas do Supabase Auth (gotrue) para chaves i18n estáveis.
 * Essas mensagens chegam em inglês direto da API e não passam pelas Edge Functions.
 */
function mapSupabaseAuthMessage(raw: string): string | null {
  const m = raw.toLowerCase();
  const tryKey = (key: string) =>
    i18n.exists(key) ? i18n.t(key) : null;

  if (m.includes("invalid login credentials")) return tryKey("errors.auth.invalidCredentials");
  if (m.includes("email not confirmed")) return tryKey("errors.auth.emailNotConfirmed");
  if (m.includes("user already registered") || m.includes("already been registered"))
    return tryKey("errors.auth.userAlreadyRegistered");
  if (m.includes("user not found")) return tryKey("errors.auth.userNotFound");
  if (m.includes("password should be at least")) return tryKey("errors.auth.passwordTooShort");
  if (m.includes("rate limit") || m.includes("too many requests"))
    return tryKey("errors.auth.rateLimited");
  if (m.includes("token has expired") || m.includes("invalid token") || m.includes("jwt expired"))
    return tryKey("errors.auth.invalidToken");
  if (m.includes("signup") && m.includes("disabled")) return tryKey("errors.auth.signupDisabled");
  if (m.includes("network") || m.includes("failed to fetch"))
    return tryKey("errors.auth.networkError");
  return null;
}

/**
 * Traduz um payload de erro do backend para uma string pronta para UI.
 * Sempre retorna uma string não vazia.
 */
export function translateError(
  err: FnErrorPayload | string | null | undefined,
): string {
  if (!err) {
    return i18n.t(FALLBACK_KEY, { defaultValue: "Algo deu errado" });
  }
  if (typeof err === "string") {
    // Compat: se vier string, tenta usar como code; senão devolve a própria string.
    if (i18n.exists(`errors.${err}`)) {
      return i18n.t(`errors.${err}`);
    }
    // Reconhece mensagens cruas do Supabase Auth (gotrue) e mapeia para i18n.
    const mapped = mapSupabaseAuthMessage(err);
    if (mapped) return mapped;
    return err;
  }
  const key = `errors.${err.code}`;
  if (i18n.exists(key)) {
    return i18n.t(key, err.details as Record<string, unknown> | undefined);
  }
  if (err.message) return err.message;
  return i18n.t(FALLBACK_KEY, { defaultValue: "Algo deu errado" });
}
