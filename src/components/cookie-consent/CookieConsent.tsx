import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Cookie, Shield, BarChart3, Megaphone, Settings2, X } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCookieConsent } from "./CookieConsentProvider";
import {
  DEFAULT_PREFERENCES,
  type CookiePreferences,
} from "@/lib/cookie-consent";

export function CookieConsent() {
  const { t } = useTranslation();
  const {
    hydrated,
    hasConsented,
    preferences,
    isSettingsOpen,
    openSettings,
    closeSettings,
    acceptAll,
    rejectNonEssential,
    savePreferences,
  } = useCookieConsent();

  const [draft, setDraft] = useState<CookiePreferences>(preferences);
  const [bannerVisible, setBannerVisible] = useState(false);

  useEffect(() => {
    if (isSettingsOpen) {
      setDraft(preferences);
    }
  }, [isSettingsOpen, preferences]);

  useEffect(() => {
    if (hydrated && !hasConsented) {
      const tm = setTimeout(() => setBannerVisible(true), 150);
      return () => clearTimeout(tm);
    }
    setBannerVisible(false);
  }, [hydrated, hasConsented]);

  return (
    <>
      {hydrated && !hasConsented && (
        <div
          role="dialog"
          aria-live="polite"
          aria-label={t("cookies.bannerAria")}
          className={`fixed inset-x-0 bottom-0 z-50 transform px-4 pb-4 transition-all duration-500 ease-out sm:px-6 sm:pb-6 ${
            bannerVisible ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
          }`}
        >
          <div className="mx-auto flex max-w-4xl flex-col gap-4 rounded-xl border border-border/60 bg-card p-5 shadow-[var(--shadow-lg)] sm:p-6 md:flex-row md:items-center">
            <div className="flex flex-1 items-start gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-primary-foreground"
                style={{ background: "var(--gradient-brand)" }}
              >
                <Cookie className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">{t("cookies.title")}</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  <Trans
                    i18nKey="cookies.description"
                    components={{
                      link: (
                        <Link
                          to="/privacy"
                          className="font-medium text-primary underline-offset-2 hover:underline"
                        />
                      ),
                    }}
                  />
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row md:flex-col md:gap-2 lg:flex-row">
              <Button variant="ghost" size="sm" onClick={openSettings} className="gap-1.5">
                <Settings2 className="h-3.5 w-3.5" />
                {t("cookies.configure")}
              </Button>
              <Button variant="outline" size="sm" onClick={rejectNonEssential}>
                {t("cookies.rejectOptional")}
              </Button>
              <Button size="sm" onClick={acceptAll}>
                {t("cookies.acceptAll")}
              </Button>
            </div>
          </div>
        </div>
      )}

      <Dialog open={isSettingsOpen} onOpenChange={(o) => (o ? null : closeSettings())}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Cookie className="h-5 w-5 text-primary" />
              {t("cookies.preferences")}
            </DialogTitle>
            <DialogDescription>{t("cookies.preferencesDesc")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <CategoryRow
              icon={<Shield className="h-4 w-4" />}
              title={t("cookies.essential")}
              description={t("cookies.essentialDesc")}
              checked
              disabled
            />
            <CategoryRow
              icon={<BarChart3 className="h-4 w-4" />}
              title={t("cookies.analytics")}
              description={t("cookies.analyticsDesc")}
              checked={draft.analytics}
              onChange={(v) => setDraft((d) => ({ ...d, analytics: v }))}
            />
            <CategoryRow
              icon={<Megaphone className="h-4 w-4" />}
              title={t("cookies.marketing")}
              description={t("cookies.marketingDesc")}
              checked={draft.marketing}
              onChange={(v) => setDraft((d) => ({ ...d, marketing: v }))}
            />
            <CategoryRow
              icon={<Settings2 className="h-4 w-4" />}
              title={t("cookies.functional")}
              description={t("cookies.functionalDesc")}
              checked={draft.functional}
              onChange={(v) => setDraft((d) => ({ ...d, functional: v }))}
            />
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDraft(DEFAULT_PREFERENCES)}
              className="gap-1.5"
            >
              <X className="h-3.5 w-3.5" />
              {t("cookies.essentialsOnly")}
            </Button>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" size="sm" onClick={acceptAll}>
                {t("cookies.acceptAll")}
              </Button>
              <Button size="sm" onClick={() => savePreferences(draft)}>
                {t("cookies.savePrefs")}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CategoryRow({
  icon,
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border/60 bg-muted/30 p-3">
      <div className="flex flex-1 items-start gap-3">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
          {icon}
        </div>
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
        </div>
      </div>
      <Switch
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onChange?.(v)}
        aria-label={title}
      />
    </div>
  );
}
