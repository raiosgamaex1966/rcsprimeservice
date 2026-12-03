// Authenticated profile updater. Multiple independent operations on a single
// endpoint, dispatched by the `action` field.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { requireAuth, jsonResponse, errorResponse, corsHeaders } from "../_shared/auth.ts";

const PASSWORD_RULES: { id: string; test: (p: string) => boolean }[] = [
  { id: "length", test: (p) => p.length >= 8 },
  { id: "uppercase", test: (p) => /[A-Z]/.test(p) },
  { id: "lowercase", test: (p) => /[a-z]/.test(p) },
  { id: "number", test: (p) => /[0-9]/.test(p) },
  { id: "special", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validatePassword(p: string): Response | null {
  if (typeof p !== "string" || p.length === 0)
    return errorResponse("auth.passwordRequired", 400, "Senha obrigatória");
  if (p.length > 256)
    return errorResponse("auth.passwordTooLong", 400, "Senha muito longa");
  const failed = PASSWORD_RULES.filter((r) => !r.test(p)).map((r) => r.id);
  if (failed.length > 0) {
    return errorResponse(
      "auth.passwordRequirements",
      400,
      "Senha não atende aos requisitos",
      { failed },
    );
  }
  return null;
}

async function verifyCurrentPassword(
  email: string,
  password: string,
): Promise<boolean> {
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
  if (!SUPABASE_URL || !ANON_KEY) return false;
  if (!password || password.length === 0 || password.length > 256) return false;

  const probe = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await probe.auth.signInWithPassword({ email, password });
  if (error || !data.session) return false;
  try {
    await probe.auth.signOut();
  } catch {
    /* ignore */
  }
  return true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405, "Method not allowed");

  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse("http.invalidJson", 400, "Corpo da requisição inválido");
  }

  const action = typeof body.action === "string" ? body.action : "";

  // ---------- update_name --------------------------------------------------
  if (action === "update_name") {
    const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
    if (fullName.length === 0)
      return errorResponse("profile.nameRequired", 400, "Informe seu nome completo");
    if (fullName.length > 120)
      return errorResponse("profile.nameTooLong", 400, "Nome muito longo (máx. 120 caracteres)");

    const { error } = await ctx.admin
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", ctx.userId);

    if (error) {
      console.error("update_name failed", error);
      return errorResponse("profile.updateNameFailed", 500, "Não foi possível atualizar o nome");
    }
    return jsonResponse({ data: { ok: true }, error: null });
  }

  // ---------- update_email -------------------------------------------------
  if (action === "update_email") {
    if (!ctx.email) return errorResponse("profile.emailUnavailable", 400, "Email atual indisponível");

    const currentPassword =
      typeof body.current_password === "string" ? body.current_password : "";
    const newEmail =
      typeof body.new_email === "string" ? body.new_email.trim().toLowerCase() : "";

    if (!EMAIL_RE.test(newEmail) || newEmail.length > 254) {
      return errorResponse("profile.invalidNewEmail", 400, "Novo email inválido");
    }
    if (newEmail === ctx.email.toLowerCase()) {
      return errorResponse("profile.sameEmail", 400, "O novo email é igual ao atual");
    }

    const ok = await verifyCurrentPassword(ctx.email, currentPassword);
    if (!ok) return errorResponse("auth.currentPasswordWrong", 401, "Senha atual incorreta");

    const { error: authErr } = await ctx.admin.auth.admin.updateUserById(ctx.userId, {
      email: newEmail,
    });
    if (authErr) {
      console.error("update_email auth failed", authErr);
      const code = authErr.message?.toLowerCase().includes("registered")
        ? "profile.emailAlreadyUsed"
        : "profile.updateEmailFailed";
      const msg = code === "profile.emailAlreadyUsed"
        ? "Este email já está em uso"
        : "Não foi possível atualizar o email";
      return errorResponse(code, 400, msg);
    }

    await ctx.admin
      .from("profiles")
      .update({ email: newEmail })
      .eq("id", ctx.userId);

    return jsonResponse({ data: { ok: true }, error: null });
  }

  // ---------- update_password ----------------------------------------------
  if (action === "update_password") {
    if (!ctx.email) return errorResponse("profile.emailUnavailable", 400, "Email atual indisponível");

    const currentPassword =
      typeof body.current_password === "string" ? body.current_password : "";
    const newPassword =
      typeof body.new_password === "string" ? body.new_password : "";

    const pwErr = validatePassword(newPassword);
    if (pwErr) return pwErr;

    if (newPassword === currentPassword) {
      return errorResponse(
        "profile.newPasswordSameAsCurrent",
        400,
        "A nova senha deve ser diferente da atual",
      );
    }

    const ok = await verifyCurrentPassword(ctx.email, currentPassword);
    if (!ok) return errorResponse("auth.currentPasswordWrong", 401, "Senha atual incorreta");

    const { error: authErr } = await ctx.admin.auth.admin.updateUserById(ctx.userId, {
      password: newPassword,
    });
    if (authErr) {
      console.error("update_password auth failed", authErr);
      return errorResponse("profile.updatePasswordFailed", 400, "Não foi possível atualizar a senha");
    }

    return jsonResponse({ data: { ok: true }, error: null });
  }

  // ---------- update_avatar ------------------------------------------------
  if (action === "update_avatar") {
    const raw = body.avatar_url;
    let nextUrl: string | null = null;
    if (raw === null) {
      nextUrl = null;
    } else if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (trimmed.length === 0) {
        nextUrl = null;
      } else {
        if (trimmed.length > 1024)
          return errorResponse("profile.avatarUrlTooLong", 400, "URL do avatar muito longa");
        if (!/^https?:\/\//i.test(trimmed))
          return errorResponse("profile.avatarUrlInvalid", 400, "URL do avatar inválida");
        nextUrl = trimmed;
      }
    } else {
      return errorResponse("profile.avatarInvalid", 400, "Avatar inválido");
    }

    const { error } = await ctx.admin
      .from("profiles")
      .update({ avatar_url: nextUrl })
      .eq("id", ctx.userId);

    if (error) {
      console.error("update_avatar failed", error);
      return errorResponse("profile.updateAvatarFailed", 500, "Não foi possível atualizar o avatar");
    }
    return jsonResponse({ data: { ok: true }, error: null });
  }

  // ---------- delete_account -----------------------------------------------
  if (action === "delete_account") {
    if (!ctx.email) return errorResponse("profile.emailUnavailable", 400, "Email atual indisponível");

    const currentPassword =
      typeof body.current_password === "string" ? body.current_password : "";
    const confirmEmail =
      typeof body.confirm_email === "string"
        ? body.confirm_email.trim().toLowerCase()
        : "";

    if (confirmEmail !== ctx.email.toLowerCase()) {
      return errorResponse("profile.confirmEmailMismatch", 400, "O email de confirmação não confere");
    }

    const ok = await verifyCurrentPassword(ctx.email, currentPassword);
    if (!ok) return errorResponse("auth.currentPasswordWrong", 401, "Senha atual incorreta");

    const { data: ownRole } = await ctx.admin
      .from("user_roles")
      .select("id")
      .eq("user_id", ctx.userId)
      .eq("role", "admin")
      .is("tenant_id", null)
      .maybeSingle();

    if (ownRole) {
      const { data: activeAdmins, error: cntErr } = await ctx.admin
        .from("user_roles")
        .select("user_id, profiles!inner(deactivated_at)")
        .eq("role", "admin")
        .is("tenant_id", null)
        .is("profiles.deactivated_at", null);

      if (cntErr) {
        console.error("delete_account count admins error", cntErr);
        return errorResponse("users.adminCountFailed", 500, "Falha ao verificar admins ativos");
      }
      if ((activeAdmins?.length ?? 0) <= 1) {
        return errorResponse(
          "profile.lastAdminCannotDelete",
          400,
          "Você é o último administrador ativo e não pode excluir sua própria conta. Promova outro admin antes.",
        );
      }
    }

    try {
      const { data: files } = await ctx.admin.storage
        .from("avatars")
        .list(ctx.userId, { limit: 100 });
      if (files && files.length > 0) {
        const paths = files.map((f) => `${ctx.userId}/${f.name}`);
        await ctx.admin.storage.from("avatars").remove(paths);
      }
    } catch (e) {
      console.warn("delete_account: avatar cleanup failed", e);
    }

    const { error: delErr } = await ctx.admin.auth.admin.deleteUser(ctx.userId);
    if (delErr) {
      console.error("delete_account auth delete failed", delErr);
      return errorResponse(
        "profile.deleteAccountFailed",
        500,
        "Não foi possível excluir a conta",
      );
    }

    return jsonResponse({ data: { ok: true }, error: null });
  }

  return errorResponse("errors.invalidAction", 400, "Ação inválida");
});
