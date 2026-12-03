import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { PasswordConfirmInput } from "@/components/auth/PasswordConfirmInput";
import { evaluatePassword } from "@/lib/password";
import { CheckCircle2, ShieldAlert, Loader2 } from "lucide-react";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — RCS Prime ProService" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ResetPasswordPage,
});

type Status = "checking" | "ready" | "invalid" | "done";

function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let resolved = false;

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) {
        resolved = true;
        setStatus("ready");
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (resolved) return;
      if (data.session) {
        setStatus("ready");
      } else {
        setTimeout(() => {
          if (!resolved) {
            supabase.auth.getSession().then(({ data: d }) => {
              if (d.session) setStatus("ready");
              else setStatus("invalid");
            });
          }
        }, 800);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const evalRes = evaluatePassword(password);
    if (!evalRes.allValid) {
      toast.error(t("auth.errors.passwordMinRules"));
      return;
    }
    if (password !== confirm) {
      toast.error(t("auth.errors.passwordMismatch"));
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setStatus("done");
    toast.success(t("auth.resetSuccess"));
    await supabase.auth.signOut();
    setTimeout(() => navigate({ to: "/login" }), 1500);
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4 py-10"
      style={{ background: "var(--gradient-subtle)" }}
    >
      <Card className="w-full max-w-md p-8 shadow-[var(--shadow-lg)] border-border/60">
        <div className="mb-6 text-center">
          <div
            className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl text-primary-foreground"
            style={{ background: "var(--gradient-brand)" }}
          >
            <span className="text-xl font-bold">W</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {t("auth.resetTitle")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("auth.resetSubtitle")}</p>
        </div>

        {status === "checking" && (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{t("auth.resetValidating")}</p>
          </div>
        )}

        {status === "invalid" && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">{t("auth.resetInvalid")}</h2>
            <p className="text-sm text-muted-foreground">{t("auth.resetInvalidDesc")}</p>
            <Button asChild className="mt-2 w-full">
              <Link to="/login">{t("auth.resetBackToLogin")}</Link>
            </Button>
          </div>
        )}

        {status === "ready" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <PasswordInput
              label={t("auth.newPassword")}
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              placeholder={t("auth.newPasswordPlaceholder")}
              disabled={submitting}
            />
            <PasswordConfirmInput
              label={t("auth.confirmNewPassword")}
              value={confirm}
              onChange={setConfirm}
              compareTo={password}
              autoComplete="new-password"
              disabled={submitting}
            />
            <Button
              type="submit"
              className="w-full"
              disabled={
                submitting ||
                !evaluatePassword(password).allValid ||
                password !== confirm
              }
            >
              {submitting ? t("common.saving") : t("auth.resetSubmit")}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              <Link to="/login" className="font-medium text-primary hover:underline">
                {t("auth.resetCancel")}
              </Link>
            </p>
          </form>
        )}

        {status === "done" && (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">{t("auth.resetDone")}</h2>
            <p className="text-sm text-muted-foreground">{t("auth.resetRedirecting")}</p>
          </div>
        )}
      </Card>
    </div>
  );
}
