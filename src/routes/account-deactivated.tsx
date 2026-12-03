import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldOff, ArrowLeft, Loader2, MessageSquareWarning } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { callFn } from "@/lib/api";
import i18n from "@/i18n";

type Search = { email?: string };

export const Route = createFileRoute("/account-deactivated")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    email: typeof search.email === "string" ? search.email : undefined,
  }),
  head: () => ({
    meta: [
      { title: i18n.t("deactivated.metaTitle") },
      {
        name: "description",
        content: i18n.t("deactivated.metaDesc"),
      },
      { property: "og:title", content: i18n.t("deactivated.metaTitle") },
      {
        property: "og:description",
        content: i18n.t("deactivated.metaDesc"),
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AccountDeactivatedPage,
});

function AccountDeactivatedPage() {
  const { t } = useTranslation();
  const { email } = Route.useSearch();
  const [reason, setReason] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(!!email);

  useEffect(() => {
    if (!email) {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      const res = await callFn<{ deactivated: boolean; reason: string | null }>(
        "account-status",
        { email },
      );
      if (!active) return;
      setReason(res.data?.deactivated ? res.data.reason : null);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [email]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <Card className="w-full max-w-md border-border/60 p-8 text-center shadow-[var(--shadow-md)]">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
          <ShieldOff className="h-7 w-7 text-destructive" aria-hidden />
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {t("deactivated.title")}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("deactivated.body")}</p>

        {loading ? (
          <div className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {t("deactivated.loadingDetails")}
          </div>
        ) : reason ? (
          <div className="mt-5 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-left">
            <div className="flex items-center gap-2">
              <MessageSquareWarning className="h-4 w-4 text-destructive" />
              <p className="text-xs font-semibold uppercase tracking-wide text-destructive">
                {t("deactivated.reasonLabel")}
              </p>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-foreground whitespace-pre-wrap break-words">
              {reason}
            </p>
          </div>
        ) : null}

        <div className="mt-6 rounded-lg border border-border/60 bg-muted/40 p-4 text-left">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("deactivated.nextSteps")}
          </p>
          <ul className="mt-2 space-y-1.5 text-sm text-foreground">
            <li>• {t("deactivated.step1")}</li>
            <li>• {t("deactivated.step2")}</li>
            <li>• {t("deactivated.step3")}</li>
          </ul>
        </div>

        <Button asChild className="mt-6 w-full">
          <Link to="/login">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("deactivated.backToLogin")}
          </Link>
        </Button>
      </Card>
    </main>
  );
}
