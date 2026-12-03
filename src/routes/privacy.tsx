import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Cookie } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCookieConsent } from "@/components/cookie-consent/CookieConsentProvider";
import i18n from "@/i18n";

import { buildSeo } from "@/lib/seo";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    ...buildSeo({
      title: i18n.t("privacy.metaTitle"),
      description: i18n.t("privacy.metaDesc"),
      path: "/privacy",
    }),
  }),
  component: PrivacyPage,
});

const LAST_UPDATED = new Date("2026-04-19T00:00:00.000Z");

function PrivacyPage() {
  const router = useRouter();
  const { openSettings } = useCookieConsent();
  const { t, i18n: i18nInstance } = useTranslation();
  const formattedDate = new Intl.DateTimeFormat(i18nInstance.language, { dateStyle: "long" }).format(LAST_UPDATED);

  return (
    <div className="min-h-screen px-4 py-10" style={{ background: "var(--gradient-subtle)" }}>
      <div className="mx-auto w-full max-w-3xl">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.history.back()}
          className="mb-4 -ml-2 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {t("common.back")}
        </Button>

        <Card className="border-border/60 p-8 shadow-[var(--shadow-md)] sm:p-10">
          <header className="mb-8 border-b border-border pb-6">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">{t("privacy.title")}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{t("privacy.lastUpdated", { date: formattedDate })}</p>
          </header>

          <article className="space-y-8 text-sm leading-relaxed text-foreground">
            <Section title={t("privacy.sections.who.title")}>
              <p>{t("privacy.sections.who.body")}</p>
            </Section>

            <Section title={t("privacy.sections.data.title")}>
              <p>{t("privacy.sections.data.intro")}</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong>{t("privacy.sections.data.registrationLabel")}</strong>: {t("privacy.sections.data.registration")}
                </li>
                <li>
                  <strong>{t("privacy.sections.data.workspaceLabel")}</strong>: {t("privacy.sections.data.workspace")}
                </li>
                <li>
                  <strong>{t("privacy.sections.data.usageLabel")}</strong>: {t("privacy.sections.data.usage")}
                </li>
                <li>
                  <strong>{t("privacy.sections.data.cookiesLabel")}</strong>: {t("privacy.sections.data.cookies")}
                </li>
              </ul>
              <p>{t("privacy.sections.data.noSensitive")}</p>
            </Section>

            <Section title={t("privacy.sections.usage.title")}>
              <ul className="list-disc space-y-2 pl-5">
                <li>{t("privacy.sections.usage.item1")}</li>
                <li>{t("privacy.sections.usage.item2")}</li>
                <li>{t("privacy.sections.usage.item3")}</li>
                <li>{t("privacy.sections.usage.item4")}</li>
                <li>{t("privacy.sections.usage.item5")}</li>
              </ul>
            </Section>

            <Section title={t("privacy.sections.legal.title")}>
              <p>{t("privacy.sections.legal.intro")}</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong>{t("privacy.sections.legal.contractLabel")}</strong>: {t("privacy.sections.legal.contract")}
                </li>
                <li>
                  <strong>{t("privacy.sections.legal.interestLabel")}</strong>: {t("privacy.sections.legal.interest")}
                </li>
                <li>
                  <strong>{t("privacy.sections.legal.obligationLabel")}</strong>: {t("privacy.sections.legal.obligation")}
                </li>
                <li>
                  <strong>{t("privacy.sections.legal.consentLabel")}</strong>: {t("privacy.sections.legal.consent")}
                </li>
              </ul>
            </Section>

            <Section title={t("privacy.sections.sharing.title")}>
              <p>{t("privacy.sections.sharing.body")}</p>
            </Section>

            <Section title={t("privacy.sections.security.title")}>
              <ul className="list-disc space-y-2 pl-5">
                <li>{t("privacy.sections.security.item1")}</li>
                <li>{t("privacy.sections.security.item2")}</li>
                <li>{t("privacy.sections.security.item3")}</li>
                <li>{t("privacy.sections.security.item4")}</li>
                <li>{t("privacy.sections.security.item5")}</li>
              </ul>
              <p>{t("privacy.sections.security.body")}</p>
            </Section>

            <Section title={t("privacy.sections.retention.title")}>
              <p>{t("privacy.sections.retention.body")}</p>
            </Section>

            <Section title={t("privacy.sections.rights.title")}>
              <p>{t("privacy.sections.rights.intro")}</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>{t("privacy.sections.rights.item1")}</li>
                <li>{t("privacy.sections.rights.item2")}</li>
                <li>{t("privacy.sections.rights.item3")}</li>
                <li>{t("privacy.sections.rights.item4")}</li>
                <li>{t("privacy.sections.rights.item5")}</li>
              </ul>
              <p>{t("privacy.sections.rights.body")}</p>
            </Section>

            <Section title={t("privacy.sections.cookies.title")}>
              <p>{t("privacy.sections.cookies.body")}</p>
            </Section>

            <Section title={t("privacy.sections.transfer.title")}>
              <p>{t("privacy.sections.transfer.body")}</p>
            </Section>

            <Section title={t("privacy.sections.changes.title")}>
              <p>{t("privacy.sections.changes.body")}</p>
            </Section>

            <Section title={t("privacy.sections.contact.title")}>
              <p>{t("privacy.sections.contact.body")}</p>
            </Section>
          </article>

          <footer className="mt-10 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              <Trans
                i18nKey="privacy.seeAlso"
                components={{ link: <Link to="/terms" className="text-primary underline" /> }}
              />
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => router.history.back()}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                {t("common.back")}
              </Button>
              <Button variant="outline" size="sm" onClick={openSettings}>
                <Cookie className="mr-2 h-4 w-4" />
                {t("cookies.configureCookies")}
              </Button>
            </div>
          </footer>
        </Card>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-base font-semibold text-foreground">{title}</h2>
      <div className="space-y-3 text-muted-foreground">{children}</div>
    </section>
  );
}
