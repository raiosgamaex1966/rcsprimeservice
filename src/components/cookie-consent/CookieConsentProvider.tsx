// React context + hook for the LGPD cookie consent system.
// Exposes the current preferences, whether the user has decided yet,
// and helpers to accept/reject/save granular preferences and to reopen
// the configuration modal from anywhere (e.g. a footer link).

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ACCEPT_ALL_PREFERENCES,
  DEFAULT_PREFERENCES,
  readConsent,
  writeConsent,
  type CookieConsentRecord,
  type CookiePreferences,
} from "@/lib/cookie-consent";

type CookieConsentContextValue = {
  /** True once we've read localStorage on the client (avoids SSR flicker). */
  hydrated: boolean;
  /** The stored consent record, or null if the user hasn't decided yet. */
  record: CookieConsentRecord | null;
  /** Effective preferences (defaults — all non-essential off — until decided). */
  preferences: CookiePreferences;
  /** True if the user has made an explicit choice. */
  hasConsented: boolean;
  /** Show the settings modal (also used from the footer "Cookies" link). */
  openSettings: () => void;
  /** Internal: whether the settings modal is currently open. */
  isSettingsOpen: boolean;
  closeSettings: () => void;
  acceptAll: () => void;
  rejectNonEssential: () => void;
  savePreferences: (prefs: CookiePreferences) => void;
};

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null);

export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [record, setRecord] = useState<CookieConsentRecord | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Hydrate from localStorage after mount (SSR-safe).
  useEffect(() => {
    setRecord(readConsent());
    setHydrated(true);
  }, []);

  const persist = useCallback((prefs: CookiePreferences) => {
    const next = writeConsent(prefs);
    setRecord(next);
    setIsSettingsOpen(false);
  }, []);

  const value = useMemo<CookieConsentContextValue>(
    () => ({
      hydrated,
      record,
      preferences: record?.preferences ?? DEFAULT_PREFERENCES,
      hasConsented: record !== null,
      isSettingsOpen,
      openSettings: () => setIsSettingsOpen(true),
      closeSettings: () => setIsSettingsOpen(false),
      acceptAll: () => persist(ACCEPT_ALL_PREFERENCES),
      rejectNonEssential: () => persist(DEFAULT_PREFERENCES),
      savePreferences: (prefs) => persist(prefs),
    }),
    [hydrated, record, isSettingsOpen, persist],
  );

  return (
    <CookieConsentContext.Provider value={value}>
      {children}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error("useCookieConsent must be used inside <CookieConsentProvider>");
  }
  return ctx;
}

/**
 * Convenience hook for feature gating:
 *   const canAnalytics = useConsent("analytics");
 *   if (canAnalytics) loadGoogleAnalytics();
 */
export function useConsent(category: keyof CookiePreferences): boolean {
  const { preferences, hasConsented } = useCookieConsent();
  if (category === "essential") return true;
  // Until the user explicitly consents, non-essential categories are OFF.
  if (!hasConsented) return false;
  return preferences[category] === true;
}
