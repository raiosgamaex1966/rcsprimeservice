import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import i18n from "@/i18n";

import { buildSeo } from "@/lib/seo";

export const Route = createFileRoute("/terms")({
  head: () => ({
    ...buildSeo({
      title: i18n.t("terms.metaTitle"),
      description: i18n.t("terms.metaDesc"),
      path: "/terms",
    }),
  }),
  component: TermsPage,
});

const LAST_UPDATED = new Date("2026-04-19T00:00:00.000Z");

function TermsPage() {
  const router = useRouter();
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
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">{t("terms.title")}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{t("terms.lastUpdated", { date: formattedDate })}</p>
          </header>

          <article className="prose-legal space-y-8 text-sm leading-relaxed text-foreground">
            <Section title={t("terms.sections.acceptance.title")}>
              <p>
                <Trans
                  i18nKey="terms.sections.acceptance.body"
                  components={{ privacyLink: <Link to="/privacy" className="text-primary underline" /> }}
                />
              </p>
            </Section>

            <Section title={t("terms.sections.service.title")}>
              <p>{t("terms.sections.service.body")}</p>
            </Section>

            <Section title={t("terms.sections.account.title")}>
              <ul className="list-disc space-y-2 pl-5">
                <li>{t("terms.sections.account.item1")}</li>
                <li>{t("terms.sections.account.item2")}</li>
                <li>{t("terms.sections.account.item3")}</li>
                <li>{t("terms.sections.account.item4")}</li>
              </ul>
            </Section>

            <Section title={t("terms.sections.acceptableUse.title")}>
              <p>{t("terms.sections.acceptableUse.intro")}</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>{t("terms.sections.acceptableUse.item1")}</li>
                <li>{t("terms.sections.acceptableUse.item2")}</li>
                <li>{t("terms.sections.acceptableUse.item3")}</li>
                <li>{t("terms.sections.acceptableUse.item4")}</li>
                <li>{t("terms.sections.acceptableUse.item5")}</li>
              </ul>
            </Section>

            <Section title={t("terms.sections.content.title")}>
              <p>{t("terms.sections.content.body1")}</p>
              <p>{t("terms.sections.content.body2")}</p>
            </Section>

            <Section title={t("terms.sections.intellectual.title")}>
              <p>{t("terms.sections.intellectual.body")}</p>
            </Section>

            <Section title={t("terms.sections.payments.title")}>
              <p>{t("terms.sections.payments.body")}</p>
            </Section>

            <Section title={t("terms.sections.suspension.title")}>
              <p>{t("terms.sections.suspension.body")}</p>
            </Section>

            <Section title={t("terms.sections.liability.title")}>
              <p>{t("terms.sections.liability.body")}</p>
            </Section>

            <Section title={t("terms.sections.changes.title")}>
              <p>{t("terms.sections.changes.body")}</p>
            </Section>

            <Section title={t("terms.sections.law.title")}>
              <p>{t("terms.sections.law.body")}</p>
            </Section>

            <Section title={t("terms.sections.contact.title")}>
              <p>{t("terms.sections.contact.body")}</p>
            </Section>
          </article>

          <footer className="mt-10 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              <Trans
                i18nKey="terms.seeAlso"
                components={{ link: <Link to="/privacy" className="text-primary underline" /> }}
              />
            </p>
            <Button variant="outline" size="sm" onClick={() => router.history.back()}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("common.back")}
            </Button>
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
