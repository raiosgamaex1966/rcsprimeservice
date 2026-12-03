// Upload avatar do perfil profissional. Recebe base64 + mime, valida,
// envia para bucket "avatars" (pasta por user_id) e atualiza
// professionals.avatar_url e profiles.avatar_url.
import { corsHeaders, errorResponse, jsonResponse, requireAuth } from "../_shared/auth.ts";

const MAX_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function decodeBase64(b64: string): Uint8Array {
  const clean = b64.includes(",") ? b64.split(",")[1] : b64;
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return errorResponse("http.methodNotAllowed", 405);

  const auth = await requireAuth(req);
  if (auth instanceof Response) return auth;

  let body: { action?: unknown; file_base64?: unknown; mime_type?: unknown };
  try {
    body = await req.json();
  } catch {
    return errorResponse("http.invalidJson", 400, "Invalid JSON body");
  }

  const action = typeof body.action === "string" ? body.action : "upload";

  // ---------- remove ------------------------------------------------------
  if (action === "remove") {
    // Best-effort cleanup of any pro-* files in the user's folder
    try {
      const { data: files } = await auth.admin.storage
        .from("avatars")
        .list(auth.userId, { limit: 100 });
      const targets = (files ?? [])
        .filter((f) => f.name.startsWith("pro-"))
        .map((f) => `${auth.userId}/${f.name}`);
      if (targets.length > 0) {
        await auth.admin.storage.from("avatars").remove(targets);
      }
    } catch (e) {
      console.warn("avatar remove cleanup failed", e);
    }

    const { error: upErr } = await auth.admin
      .from("professionals")
      .update({ avatar_url: null, updated_at: new Date().toISOString() })
      .eq("user_id", auth.userId);
    if (upErr) {
      console.error("professional-avatar-upload remove update", upErr);
      return errorResponse("professionals.avatarUpdateFailed", 500, upErr.message);
    }
    return jsonResponse({ data: { avatar_url: null }, error: null });
  }

  // ---------- upload ------------------------------------------------------
  const mime = typeof body.mime_type === "string" ? body.mime_type.toLowerCase() : "";
  const b64 = typeof body.file_base64 === "string" ? body.file_base64 : "";

  if (!ALLOWED.has(mime)) {
    return errorResponse(
      "professionals.avatarTypeInvalid",
      400,
      "Tipo de arquivo inválido. Use JPG, PNG ou WEBP.",
    );
  }
  if (!b64) {
    return errorResponse("professionals.avatarMissing", 400, "Arquivo ausente");
  }

  let bytes: Uint8Array;
  try {
    bytes = decodeBase64(b64);
  } catch {
    return errorResponse("professionals.avatarDecodeFailed", 400, "Falha ao decodificar arquivo");
  }
  if (bytes.byteLength === 0) {
    return errorResponse("professionals.avatarMissing", 400, "Arquivo vazio");
  }
  if (bytes.byteLength > MAX_BYTES) {
    return errorResponse(
      "professionals.avatarTooLarge",
      400,
      "Arquivo muito grande (máx. 2MB)",
    );
  }

  const ext = EXT[mime];
  const path = `${auth.userId}/pro-${Date.now()}.${ext}`;

  const { error: upErr } = await auth.admin.storage
    .from("avatars")
    .upload(path, bytes, {
      contentType: mime,
      upsert: true,
      cacheControl: "3600",
    });

  if (upErr) {
    console.error("professional-avatar-upload storage", upErr);
    return errorResponse("professionals.avatarUploadFailed", 500, upErr.message);
  }

  const { data: pub } = auth.admin.storage.from("avatars").getPublicUrl(path);
  const publicUrl = pub.publicUrl;

  // Best-effort: cleanup older pro-* files for this user
  try {
    const { data: files } = await auth.admin.storage
      .from("avatars")
      .list(auth.userId, { limit: 100 });
    const stale = (files ?? [])
      .filter((f) => f.name.startsWith("pro-") && `${auth.userId}/${f.name}` !== path)
      .map((f) => `${auth.userId}/${f.name}`);
    if (stale.length > 0) {
      await auth.admin.storage.from("avatars").remove(stale);
    }
  } catch (e) {
    console.warn("avatar upload cleanup failed", e);
  }

  const { error: profErr } = await auth.admin
    .from("professionals")
    .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
    .eq("user_id", auth.userId);
  if (profErr) {
    console.error("professional-avatar-upload prof update", profErr);
    return errorResponse("professionals.avatarUpdateFailed", 500, profErr.message);
  }

  // Sync profile avatar too (so sidebar/header reflect the change)
  await auth.admin
    .from("profiles")
    .update({ avatar_url: publicUrl })
    .eq("id", auth.userId);

  return jsonResponse({ data: { avatar_url: publicUrl }, error: null });
});
