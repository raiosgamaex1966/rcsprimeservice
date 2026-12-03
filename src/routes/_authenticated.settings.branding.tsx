import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Loader2, Palette, Upload, RotateCcw, ImageIcon, Building2, Check } from "lucide-react";
import { toast } from "sonner";
import { Trans, useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/auth/AuthProvider";
import { useBranding, DEFAULT_PRODUCT_NAME } from "@/branding/BrandingProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import { supabase } from "@/integrations/supabase/client";
import { applyBrandColor, isValidHex, normalizeHex } from "@/lib/color";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/settings/branding")({
  component: BrandingSettingsPage,
});

const DEFAULT_COLOR = "#1A8B9D"; // matches the system's default teal token
const MAX_LOGO_BYTES = 1024 * 1024; // 1MB
const ACCEPTED_LOGO = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

const PRESET_COLORS = [
  "#1A8B9D", // teal (default brand)
  "#2563EB", // blue
  "#7C3AED", // violet
  "#DB2777", // pink
  "#EA580C", // orange
  "#16A34A", // green
  "#0891B2", // cyan
  "#1F2937", // slate (neutral)
];

function BrandingSettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isGlobalAdmin, loading: authLoading } = useAuth();
  const { branding, loaded: brandingLoaded, refresh } = useBranding();
  const { resolvedTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tenantId, setTenantId] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [permLoading, setPermLoading] = useState(true);

  // Form state
  const [companyName, setCompanyName] = useState("");
  const [primaryColor, setPrimaryColor] = useState<string>(DEFAULT_COLOR);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [initial, setInitial] = useState<{
    companyName: string;
    primaryColor: string;
    logoUrl: string | null;
  } | null>(null);

  // 1) Load permissions: which tenant the user belongs to and whether they are owner.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setPermLoading(true);
      const { data, error } = await supabase
        .from("user_roles")
        .select("tenant_id, role")
        .eq("user_id", user.id);
      if (cancelled) return;
      if (error) {
        toast.error(t("branding.toasts.permissionFailed"));
        setPermLoading(false);
        return;
      }
      const ownerRow = (data ?? []).find(
        (r) => r.role === "owner" && r.tenant_id !== null,
      );
      setTenantId(ownerRow?.tenant_id ?? null);
      setIsOwner(!!ownerRow);
      setPermLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, t]);

  // 2) Hydrate the form from BrandingProvider once it's loaded.
  useEffect(() => {
    if (!brandingLoaded || !branding) return;
    const next = {
      companyName: branding.companyName,
      primaryColor: branding.primaryColor || DEFAULT_COLOR,
      logoUrl: branding.logoUrl,
    };
    setCompanyName(next.companyName);
    setPrimaryColor(next.primaryColor);
    setLogoUrl(next.logoUrl);
    setInitial(next);
  }, [brandingLoaded, branding]);

  // 3) Live preview: any color change is applied to <html> immediately so the
  // entire UI (sidebar, buttons, links, badges, etc.) reflects the new tone.
  // On unmount or save/cancel we revert to the persisted value.
  useEffect(() => {
    if (!brandingLoaded) return;
    if (isValidHex(primaryColor)) {
      applyBrandColor(primaryColor, resolvedTheme);
    }
  }, [primaryColor, resolvedTheme, brandingLoaded]);

  // Restore persisted color when the route unmounts (in case the user navigated
  // away without saving — keep the on-disk source of truth visible).
  useEffect(() => {
    return () => {
      applyBrandColor(branding?.primaryColor ?? null, resolvedTheme);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canEdit = isOwner || isGlobalAdmin;
  const dirty = useMemo(() => {
    if (!initial) return false;
    return (
      companyName.trim() !== initial.companyName ||
      primaryColor.toUpperCase() !== initial.primaryColor.toUpperCase() ||
      logoUrl !== initial.logoUrl
    );
  }, [initial, companyName, primaryColor, logoUrl]);

  const handlePickFile = () => fileInputRef.current?.click();

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    if (!file) return;
    if (!ACCEPTED_LOGO.includes(file.type)) {
      toast.error(t("branding.toasts.invalidFormat"));
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      toast.error(t("branding.toasts.imageTooLarge"));
      return;
    }
    if (!tenantId) {
      toast.error(t("branding.toasts.noWorkspace"));
      return;
    }
    setUploading(true);
    const ext = (file.name.split(".").pop() || "png").toLowerCase();
    // Sufixo aleatório (~128 bits) impede enumeração de URLs mesmo no bucket público.
    const rand = crypto.getRandomValues(new Uint8Array(16));
    const token = Array.from(rand, (b) => b.toString(16).padStart(2, "0")).join("");
    const path = `${tenantId}/logo-${Date.now()}-${token}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("tenant-logos")
      .upload(path, file, { cacheControl: "3600", upsert: false });
    if (upErr) {
      setUploading(false);
      toast.error(upErr.message || t("branding.toasts.uploadFailed"));
      return;
    }
    const { data: pub } = supabase.storage.from("tenant-logos").getPublicUrl(path);
    setLogoUrl(pub.publicUrl);
    setUploading(false);
    toast.success(t("branding.toasts.logoUploaded"));
  };

  const handleRemoveLogo = () => {
    setLogoUrl(null);
  };

  const handleResetColor = () => {
    setPrimaryColor(DEFAULT_COLOR);
  };

  const handleSave = async () => {
    if (!canEdit || !tenantId) return;
    const name = companyName.trim();
    if (name.length === 0 || name.length > 80) {
      toast.error(t("branding.toasts.nameRange"));
      return;
    }
    const hex = normalizeHex(primaryColor);
    if (!hex) {
      toast.error(t("branding.toasts.invalidColor"));
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("tenants")
      .update({
        company_name: name,
        primary_color: hex,
        logo_url: logoUrl,
      })
      .eq("id", tenantId);
    setSaving(false);
    if (error) {
      toast.error(error.message || t("branding.toasts.saveFailed"));
      return;
    }
    toast.success(t("branding.toasts.saved"));
    await refresh();
  };

  const handleCancel = () => {
    if (!initial) return;
    setCompanyName(initial.companyName);
    setPrimaryColor(initial.primaryColor);
    setLogoUrl(initial.logoUrl);
    applyBrandColor(initial.primaryColor, resolvedTheme);
  };

  if (authLoading || permLoading || !brandingLoaded) {
    return (
      <div className="flex h-full items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!canEdit) {
    return (
      <div className="mx-auto max-w-xl px-6 py-12">
        <Card className="border-border/60 p-6 text-center">
          <p className="text-sm text-muted-foreground">
            <Trans
              i18nKey="branding.permissionDenied"
              components={{ strong: <strong className="text-foreground" /> }}
            />
          </p>
          <Button variant="ghost" size="sm" className="mt-4" onClick={() => navigate({ to: "/dashboard" })}>
            {t("branding.backToDashboard")}
          </Button>
        </Card>
      </div>
    );
  }

  const previewName = companyName.trim() || branding?.tenantName || DEFAULT_PRODUCT_NAME;
  const initialChar = previewName.charAt(0).toUpperCase() || "W";

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("branding.title")}</h1>
          <Badge variant="outline" className="border-primary/30 bg-primary-soft text-primary">
            {t("branding.badge")}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("branding.subtitle")}
        </p>
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* ---------------- FORM ---------------- */}
        <Card className="border-border/60 p-6 shadow-[var(--shadow-sm)]">
          <div className="space-y-6">
            {/* Company name */}
            <div className="space-y-2">
              <Label htmlFor="company-name" className="flex items-center gap-2 text-sm font-medium">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                {t("branding.companyName")}
              </Label>
              <Input
                id="company-name"
                value={companyName}
                maxLength={80}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder={t("branding.companyPlaceholder")}
              />
              <p className="text-right text-[10px] text-muted-foreground">
                {companyName.length}/80
              </p>
            </div>

            {/* Primary color */}
            <div className="space-y-3">
              <Label className="flex items-center gap-2 text-sm font-medium">
                <Palette className="h-4 w-4 text-muted-foreground" />
                {t("branding.primaryColor")}
              </Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={isValidHex(primaryColor) ? primaryColor : DEFAULT_COLOR}
                  onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                  aria-label={t("branding.pickColorAria")}
                  className="h-10 w-14 cursor-pointer rounded-md border border-border bg-transparent p-1"
                />
                <Input
                  value={primaryColor}
                  maxLength={7}
                  onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                  className="font-mono uppercase"
                  placeholder="#RRGGBB"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetColor}
                  title={t("branding.resetColor")}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPrimaryColor(c)}
                    aria-label={t("branding.applyColorAria", { color: c })}
                    className={cn(
                      "relative h-7 w-7 rounded-full border border-border/60 transition-transform hover:scale-110",
                      primaryColor.toUpperCase() === c.toUpperCase() &&
                        "ring-2 ring-foreground ring-offset-2 ring-offset-background",
                    )}
                    style={{ backgroundColor: c }}
                  >
                    {primaryColor.toUpperCase() === c.toUpperCase() && (
                      <Check className="absolute inset-0 m-auto h-3.5 w-3.5 text-white drop-shadow" />
                    )}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {t("branding.colorHint")}
              </p>
            </div>

            {/* Logo */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2 text-sm font-medium">
                <ImageIcon className="h-4 w-4 text-muted-foreground" />
                {t("branding.logoLabel")}{" "}
                <span className="text-xs font-normal text-muted-foreground">{t("branding.logoOptional")}</span>
              </Label>
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/30">
                  {logoUrl ? (
                    <img src={logoUrl} alt="Logo" className="h-full w-full object-contain p-1" />
                  ) : (
                    <ImageIcon className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ACCEPTED_LOGO.join(",")}
                    onChange={handleFile}
                    className="hidden"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handlePickFile}
                      disabled={uploading}
                    >
                      {uploading ? (
                        <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="mr-2 h-3.5 w-3.5" />
                      )}
                      {logoUrl ? t("branding.changeLogo") : t("branding.uploadLogo")}
                    </Button>
                    {logoUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleRemoveLogo}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        {t("common.remove")}
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {t("branding.logoHint")}
                  </p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={handleCancel}
                disabled={!dirty || saving}
              >
                {t("branding.discard")}
              </Button>
              <Button type="button" onClick={handleSave} disabled={!dirty || saving}>
                {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                {t("branding.saveChanges")}
              </Button>
            </div>
          </div>
        </Card>

        {/* ---------------- LIVE PREVIEW ---------------- */}
        <Card className="border-border/60 p-6 shadow-[var(--shadow-sm)]">
          <p className="mb-4 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("branding.preview")}
          </p>

          {/* Mock header */}
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2.5">
            {logoUrl ? (
              <img src={logoUrl} alt={previewName} className="h-7 w-7 rounded object-contain" />
            ) : (
              <div
                className="flex h-7 w-7 items-center justify-center rounded text-primary-foreground"
                style={{ background: "var(--gradient-brand)" }}
              >
                <span className="text-xs font-bold">{initialChar}</span>
              </div>
            )}
            <span className="truncate text-sm font-semibold text-foreground">{previewName}</span>
          </div>

          {/* Mock controls */}
          <div className="space-y-3 rounded-lg border border-border/60 bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm">{t("branding.primaryButton")}</Button>
              <Button size="sm" variant="outline">
                {t("branding.secondaryButton")}
              </Button>
              <Badge className="border-transparent bg-primary text-primary-foreground">
                {t("branding.badgeLabel")}
              </Badge>
              <Badge variant="outline" className="border-primary/40 bg-primary-soft text-primary">
                {t("branding.softBadge")}
              </Badge>
            </div>
            <div>
              <a className="text-sm font-medium text-primary underline-offset-2 hover:underline">
                {t("branding.exampleLink")}
              </a>
            </div>
            <div className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary-soft p-2.5 text-xs text-foreground">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: primaryColor }}
              />
              {t("branding.activeHighlight")}
            </div>
          </div>

          {!brandingLoaded && (
            <Skeleton className="mt-4 h-10 w-full" />
          )}
        </Card>
      </div>
    </div>
  );
}
