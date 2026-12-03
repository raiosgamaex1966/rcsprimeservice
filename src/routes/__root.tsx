import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { AuthProvider } from "@/auth/AuthProvider";
import { BrandingProvider } from "@/branding/BrandingProvider";
import { CookieConsentProvider } from "@/components/cookie-consent/CookieConsentProvider";
import { CookieConsent } from "@/components/cookie-consent/CookieConsent";
import { ThemeProvider, themeNoFlashScript } from "@/components/theme/ThemeProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import { buildSeo, organizationJsonLd, websiteJsonLd } from "@/lib/seo";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("notFound.title")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("notFound.body")}</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("notFound.backHome")}
          </Link>
        </div>
      </div>
    </div>
  );
}

const rootSeo = buildSeo({
  title: "RCS Prime ProService — Profissionais de confiança perto de você",
  description:
    "Encontre profissionais, eletricistas, encanadores, pedreiros e pintores na sua região com RCS Prime ProService. Contato direto via WhatsApp, avaliações reais e orçamento sem compromisso.",
  path: "/",
});

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      ...rootSeo.meta,
    ],
    links: [{ rel: "stylesheet", href: appCss }, ...rootSeo.links],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(organizationJsonLd),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify(websiteJsonLd),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang={i18n.resolvedLanguage || i18n.language || "pt-BR"} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeNoFlashScript }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <ThemeProvider>
      <CookieConsentProvider>
        <AuthProvider>
          <BrandingProvider>
            <Outlet />
            <ThemedToaster />
            <CookieConsent />
          </BrandingProvider>
        </AuthProvider>
      </CookieConsentProvider>
    </ThemeProvider>
  );
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster position="bottom-right" richColors closeButton theme={resolvedTheme} />;
}
