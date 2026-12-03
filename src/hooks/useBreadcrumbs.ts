import { useLocation } from "@tanstack/react-router";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

const ROUTE_LABEL_KEYS: Record<string, string> = {
  dashboard: "nav.dashboard",
  items: "nav.items",
  profile: "nav.profile",
  settings: "nav.settings",
  branding: "nav.branding",
  admin: "nav.administration",
  users: "nav.users",
  privacy: "privacy.title",
  terms: "terms.title",
  login: "auth.signIn",
  signup: "auth.signUp",
  "reset-password": "auth.resetTitle",
  "account-deactivated": "deactivated.title",
};

export interface BreadcrumbCrumb {
  label: string;
  href: string;
  isCurrent: boolean;
  isVirtual: boolean;
}

const VIRTUAL_SEGMENTS = new Set(["admin", "settings"]);

function humanize(segment: string): string {
  const decoded = decodeURIComponent(segment);
  return decoded
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function useBreadcrumbs(): BreadcrumbCrumb[] {
  const { pathname } = useLocation();
  const { t } = useTranslation();

  return useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    return segments.map((segment, index) => {
      const href = "/" + segments.slice(0, index + 1).join("/");
      const decoded = decodeURIComponent(segment);
      const key = ROUTE_LABEL_KEYS[decoded];
      const label = key ? t(key) : humanize(segment);
      return {
        label,
        href,
        isCurrent: index === segments.length - 1,
        isVirtual: VIRTUAL_SEGMENTS.has(decoded),
      };
    });
  }, [pathname, t]);
}
