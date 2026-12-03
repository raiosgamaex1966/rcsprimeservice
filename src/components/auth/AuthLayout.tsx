import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Wrench, MessageCircle, Star, Home } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useBranding, DEFAULT_PRODUCT_NAME } from "@/branding/BrandingProvider";

/**
 * Split-screen auth layout — adaptado para o marketplace de profissionais
 * (RCS Prime ProService). O painel da esquerda comunica a proposta:
 * encontrar/oferecer serviços (encanador, eletricista, pintor, etc.) com
 * contato direto via WhatsApp e avaliações reais.
 */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  const { branding } = useBranding();
  const productName = branding?.companyName || DEFAULT_PRODUCT_NAME;
  const initial = productName.trim().charAt(0).toUpperCase() || "R";

  const features = [
    { icon: Star, key: "auth.feature.security" },
    { icon: MessageCircle, key: "auth.feature.modern" },
    { icon: Wrench, key: "auth.feature.multitenant" },
  ];

  const trades = ["Encanador", "Eletricista", "Pedreiro", "Pintor", "Serviços em geral"];

  return (
    <div className="relative grid min-h-screen lg:grid-cols-2">
      {/* Brand hero — desktop only */}
      <aside
        className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12"
        style={{ background: "var(--gradient-brand)" }}
        aria-hidden="true"
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "var(--gradient-mesh)" }}
        />
        <div className="pointer-events-none absolute inset-0 bg-dot-pattern opacity-20" />

        <div className="relative z-10 flex items-center gap-3 text-primary-foreground">
          {branding?.logoUrl ? (
            <img
              src={branding.logoUrl}
              alt=""
              className="h-11 w-11 rounded-xl bg-white/15 object-contain p-1 ring-1 ring-white/20 backdrop-blur"
            />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-lg font-bold ring-1 ring-white/20 backdrop-blur">
              {initial}
            </div>
          )}
          <span className="text-lg font-semibold tracking-tight">{productName}</span>
        </div>

        <div className="relative z-10 max-w-md text-primary-foreground">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight xl:text-4xl">
            {t("auth.heroHeadline", "A plataforma multi-tenant que sua equipe merece.")}
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-primary-foreground/80 xl:text-base">
            {t(
              "auth.heroSubheadline",
              "Painéis isolados no RCS Prime ProService, segurança por padrão e uma experiência polida para você focar no que importa.",
            )}
          </p>

          <ul className="mt-8 space-y-4">
            {features.map((f) => (
              <li key={f.key} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20 backdrop-blur">
                  <f.icon className="h-4 w-4" />
                </span>
                <span className="text-sm text-primary-foreground/90">{t(f.key)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap gap-2" aria-label="Categorias de profissionais">
            {trades.map((trade) => (
              <span
                key={trade}
                className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-primary-foreground/90 ring-1 ring-white/15 backdrop-blur"
              >
                {trade}
              </span>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-primary-foreground/60">
          © {new Date().getFullYear()} {productName}
        </p>
      </aside>

      {/* Form area */}
      <main className="relative flex min-h-screen flex-col bg-background">
        <div className="absolute right-3 top-3 z-10 flex items-center gap-1 sm:right-6 sm:top-6">
          <Link to="/">
            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-primary" title="Voltar para a Home">
              <Home className="h-4 w-4" />
            </Button>
          </Link>
          <LanguageSwitcher />
          <ThemeToggle />
        </div>

        {/* Mobile-only compact brand */}
        <div className="flex items-center gap-2 px-6 pt-6 lg:hidden">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground shadow-[var(--shadow-sm)]"
            style={{ background: "var(--gradient-brand)" }}
          >
            <span className="text-sm font-bold">{initial}</span>
          </div>
          <span className="text-sm font-semibold tracking-tight text-foreground">
            {productName}
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {title}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
            </div>

            {children}

            {footer && (
              <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
