// Public, unauthenticated endpoint.
// Validates whether an email's domain is in the disposable/temporary
// email blocklist. Returns { allowed: boolean, reason?: string }.
//
// Body: { email: string }
// Response: { data: { allowed: boolean, reason: string | null }, error: null }
//
// Used as a pre-signup gate to reduce fake/throwaway accounts now that
// email auto-confirmation is enabled.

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

function errorResponse(code: string, status = 400, message?: string) {
  return jsonResponse(
    { data: null, error: { code, message: message ?? code } },
    status,
  );
}

// Curated list of well-known disposable / temporary email providers.
// Kept inline for zero-latency lookups. Extend as needed.
const DISPOSABLE_DOMAINS = new Set<string>([
  "mailinator.com",
  "10minutemail.com",
  "10minutemail.net",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "tempmailo.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamail.biz",
  "sharklasers.com",
  "grr.la",
  "throwawaymail.com",
  "yopmail.com",
  "yopmail.net",
  "yopmail.fr",
  "trashmail.com",
  "trashmail.net",
  "trashmail.de",
  "fakeinbox.com",
  "getnada.com",
  "nada.email",
  "dispostable.com",
  "maildrop.cc",
  "mintemail.com",
  "mohmal.com",
  "mytemp.email",
  "tempinbox.com",
  "temp-inbox.com",
  "tmpmail.org",
  "tmpmail.net",
  "mailnesia.com",
  "mailcatch.com",
  "mailsac.com",
  "spambox.us",
  "spam4.me",
  "spamgourmet.com",
  "33mail.com",
  "emailondeck.com",
  "moakt.com",
  "burnermail.io",
  "anonbox.net",
  "discard.email",
  "harakirimail.com",
  "incognitomail.com",
  "mailforspam.com",
  "mailnull.com",
  "mvrht.net",
  "spamavert.com",
  "tempemail.net",
  "tempemail.com",
  "tempr.email",
  "thrott.com",
  "wegwerfmail.de",
  "wegwerfmail.net",
  "wegwerfmail.org",
  "spamex.com",
  "mailtemp.info",
  "mail-temp.com",
  "minuteinbox.com",
  "linshiyou.com",
  "pokemail.net",
  "fakemailgenerator.com",
  "tempmailaddress.com",
  "mail7.io",
  "inboxbear.com",
  "inboxkitten.com",
  "instaaddr.com",
  "moburl.com",
  "mailpoof.com",
  "smailpro.com",
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return errorResponse("http.methodNotAllowed", 405, "Method not allowed");
  }

  let body: { email?: unknown };
  try {
    body = await req.json();
  } catch {
    return errorResponse("http.invalidJson", 400, "Invalid JSON body");
  }

  const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (rawEmail.length < 3 || rawEmail.length > 254 || !rawEmail.includes("@")) {
    return errorResponse("auth.invalidEmail", 400, "Email inválido");
  }

  const domain = rawEmail.split("@")[1]?.trim();
  if (!domain || !domain.includes(".")) {
    return errorResponse("auth.invalidEmailDomain", 400, "Domínio de email inválido");
  }

  // Check exact match and parent-domain match (e.g. foo.mailinator.com)
  const parts = domain.split(".");
  const candidates: string[] = [];
  for (let i = 0; i < parts.length - 1; i++) {
    candidates.push(parts.slice(i).join("."));
  }

  const isDisposable = candidates.some((c) => DISPOSABLE_DOMAINS.has(c));

  if (isDisposable) {
    return jsonResponse({
      data: { allowed: false, reason: "disposable" },
      error: null,
    });
  }

  return jsonResponse({
    data: { allowed: true, reason: null },
    error: null,
  });
});
