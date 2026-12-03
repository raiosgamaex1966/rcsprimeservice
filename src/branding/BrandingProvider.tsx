import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/auth/AuthProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import { applyBrandColor } from "@/lib/color";

export const DEFAULT_PRODUCT_NAME = "RCS Prime ProService";

export type Branding = {
  // Already resolved with fallback applied — never null after loaded=true
  companyName: string;
  primaryColor: string | null;
  logoUrl: string | null;
  // Original tenant name for reference / fallback
  tenantName: string;
};

type BrandingContextValue = {
  /**
   * `loaded` is the critical no-flash signal. Layout components should NOT
   * render branded UI until this is true (the layout shows a neutral spinner
   * while loading). After it flips to true, CSS vars are guaranteed applied.
   */
  loaded: boolean;
  branding: Branding | null;
  refresh: () => Promise<void>;
};

const BrandingContext = createContext<BrandingContextValue | undefined>(undefined);

export function BrandingProvider({ children }: { children: ReactNode }) {
  const { session, loading: authLoading } = useAuth();
  const { resolvedTheme } = useTheme();
  const [branding, setBranding] = useState<Branding | null>(null);
  const [loaded, setLoaded] = useState(false);
  const lastTenantRef = useRef<string | null>(null);
  // Keep the latest theme readable inside `load` without making `load`'s
  // identity depend on the theme — otherwise toggling the theme would
  // invalidate `load`, retrigger the load effect, flip `loaded` back to
  // false, and the parent layout would unmount the app and show its
  // full-screen spinner (the "flashing/reloading" bug).
  const themeRef = useRef(resolvedTheme);
  useEffect(() => {
    themeRef.current = resolvedTheme;
  }, [resolvedTheme]);

  const load = useCallback(async () => {
    if (!session) {
      // Public area — no tenant. Reset everything so theme defaults apply.
      applyBrandColor(null, themeRef.current);
      lastTenantRef.current = null;
      setBranding(null);
      setLoaded(true);
      return;
    }

    const userId = session.user.id;
    // Resolve tenant_id from profile, then load branding columns.
    // Two short queries instead of a join keep RLS reasoning straightforward.
    const { data: prof, error: profErr } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", userId)
      .maybeSingle();

    if (profErr || !prof?.tenant_id) {
      applyBrandColor(null, themeRef.current);
      setBranding(null);
      setLoaded(true);
      return;
    }

    const { data: tenant, error: tenantErr } = await supabase
      .from("tenants")
      .select("id, name, company_name, primary_color, logo_url")
      .eq("id", prof.tenant_id)
      .maybeSingle();

    if (tenantErr || !tenant) {
      applyBrandColor(null, themeRef.current);
      setBranding(null);
      setLoaded(true);
      return;
    }

    lastTenantRef.current = tenant.id;
    const next: Branding = {
      companyName: tenant.company_name?.trim() || tenant.name || DEFAULT_PRODUCT_NAME,
      primaryColor: tenant.primary_color ?? null,
      logoUrl: tenant.logo_url ?? null,
      tenantName: tenant.name,
    };

    // Apply color BEFORE flipping loaded → no flash of default brand color.
    applyBrandColor(next.primaryColor, themeRef.current);
    setBranding(next);
    setLoaded(true);
  }, [session]);

  // Re-load when session changes (login/logout/refresh).
  useEffect(() => {
    if (authLoading) return;
    setLoaded(false);
    load();
  }, [authLoading, session?.user.id, load]);

  // Re-apply CSS vars when the theme switches between light/dark, since
  // dark mode uses lifted primary lightness. This NEVER flips `loaded`,
  // so the layout doesn't unmount.
  useEffect(() => {
    if (!loaded) return;
    applyBrandColor(branding?.primaryColor ?? null, resolvedTheme);
  }, [resolvedTheme, loaded, branding?.primaryColor]);

  // Keep <title> in sync with the branded name.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const name = branding?.companyName || DEFAULT_PRODUCT_NAME;
    document.title = `${name} — Painel`;
  }, [branding?.companyName]);

  const value = useMemo<BrandingContextValue>(
    () => ({ loaded, branding, refresh: load }),
    [loaded, branding, load],
  );

  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export function useBranding(): BrandingContextValue {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error("useBranding must be used within BrandingProvider");
  return ctx;
}

/**
 * Convenience: returns the resolved name to display, falling back to the
 * default product name when branding hasn't loaded yet (only used by public
 * pages that intentionally show the default).
 */
export function useDisplayName(): string {
  const { branding } = useBranding();
  return branding?.companyName || DEFAULT_PRODUCT_NAME;
}
