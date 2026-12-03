// Types and helpers for the LGPD cookie consent system.
// Storage is localStorage (per-browser): the LGPD does not require the
// preference to be tied to a user account, and this works for anonymous
// visitors too. If you later want a server-backed audit log, add an
// Edge Function that mirrors the same shape into a `cookie_consents` table.

export type CookieCategory = "essential" | "analytics" | "marketing" | "functional";

export type CookiePreferences = {
  essential: true; // always true, non-disableable
  analytics: boolean;
  marketing: boolean;
  functional: boolean;
};

export type CookieConsentRecord = {
  preferences: CookiePreferences;
  consentDate: string; // ISO 8601
  // Bump when the categories or wording change in a meaningful way so we
  // can re-prompt users for fresh consent (LGPD: consent must be informed).
  version: string;
};

export const COOKIE_CONSENT_VERSION = "2026-04-19";
export const COOKIE_CONSENT_STORAGE_KEY = "lgpd-cookie-consent-v1";

export const DEFAULT_PREFERENCES: CookiePreferences = {
  essential: true,
  analytics: false,
  marketing: false,
  functional: false,
};

export const ACCEPT_ALL_PREFERENCES: CookiePreferences = {
  essential: true,
  analytics: true,
  marketing: true,
  functional: true,
};

export function readConsent(): CookieConsentRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CookieConsentRecord;
    // Re-prompt if our consent contract changed.
    if (parsed.version !== COOKIE_CONSENT_VERSION) return null;
    // Defensive: enforce essential=true even if storage was tampered with.
    parsed.preferences.essential = true;
    return parsed;
  } catch {
    return null;
  }
}

export function writeConsent(preferences: CookiePreferences): CookieConsentRecord {
  const record: CookieConsentRecord = {
    preferences: { ...preferences, essential: true },
    consentDate: new Date().toISOString(),
    version: COOKIE_CONSENT_VERSION,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      /* quota / private mode — ignore */
    }
  }
  return record;
}

export function clearConsent(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(COOKIE_CONSENT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
