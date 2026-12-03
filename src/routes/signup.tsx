import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Trans, useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { translateError } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { PasswordConfirmInput } from "@/components/auth/PasswordConfirmInput";
import { HumanCheck } from "@/components/auth/HumanCheck";
import { evaluatePassword } from "@/lib/password";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { buildSeo } from "@/lib/seo";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/signup")({
  head: () => ({
    ...buildSeo({
      title: "Criar conta grátis — RCS Prime ProService",
      description:
        "Cadastre-se em menos de 1 minuto. Contrate profissionais verificados ou ofereça seus serviços e receba pedidos de orçamento direto pelo WhatsApp.",
      path: "/signup",
    }),
  }),
  component: SignupPage,
});

function SignupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [kind, setKind] = useState<"client" | "professional">("client");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const challengeRef = useRef<{ a: number; b: number; expected: number }>({
    a: 0,
    b: 0,
    expected: 0,
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard" });
    });
    supabase.rpc("is_registration_open").then(({ data, error }) => {
      if (error) {
        setRegistrationOpen(true);
        return;
      }
      setRegistrationOpen(data !== false);
    });
  }, [navigate]);

  const passwordEval = evaluatePassword(password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!fullName.trim()) {
      toast.error(t("auth.errors.needName"));
      return;
    }
    if (!passwordEval.allValid) {
      toast.error(t("auth.errors.weakPassword"));
      return;
    }
    if (password !== passwordConfirm) {
      toast.error(t("auth.errors.passwordMismatch"));
      return;
    }
    const answerNum = Number(captchaAnswer);
    if (!Number.isFinite(answerNum) || answerNum !== challengeRef.current.expected) {
      toast.error(t("auth.errors.captchaWrong"));
      return;
    }
    if (!acceptedTerms) {
      toast.error(t("auth.errors.needAcceptTerms"));
      return;
    }

    setLoading(true);

    const { data: domainCheck, error: domainErr } = await supabase.functions.invoke<{
      data: { allowed: boolean; reason: string | null } | null;
      error: string | null;
    }>("email-domain-check", { body: { email } });

    if (domainErr) {
      console.warn("Falha ao verificar domínio do email (Edge Function 503/etc). Ignorando verificação prévia.", domainErr);
    } else if (domainCheck?.data && !domainCheck.data.allowed) {
      setLoading(false);
      toast.error(domainCheck.data.reason ?? t("auth.errors.domainNotAllowed"));
      return;
    }

    const { data: validation, error: validationErr } = await supabase.functions.invoke<{
      data: { valid: true } | null;
      error: string | null;
    }>("signup-validate", {
      body: {
        password,
        captcha: {
          a: challengeRef.current.a,
          b: challengeRef.current.b,
          answer: answerNum,
        },
      },
    });

    if (validationErr || validation?.error) {
      setLoading(false);
      const msg =
        validation?.error ??
        (validationErr instanceof Error ? validationErr.message : t("auth.errors.validationFailed"));
      try {
        const ctxBody = (validationErr as unknown as { context?: { body?: string } })
          ?.context?.body;
        if (ctxBody) {
          const parsed = JSON.parse(ctxBody);
          if (parsed?.error) {
            toast.error(translateError(parsed.error));
            setCaptchaAnswer("");
            return;
          }
        }
      } catch {
        /* ignore */
      }
      toast.error(msg);
      setCaptchaAnswer("");
      return;
    }

    const { data: signUpData, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
        data: { full_name: fullName, kind },
      },
    });
    if (error) {
      setLoading(false);
      toast.error(translateError(error.message));
      return;
    }

    // Registra a aceitação dos termos (apenas se a sessão foi criada - sem confirmação de email)
    if (signUpData.session) {
      supabase.functions.invoke("accept-terms", { body: {} }).then(({ error: termsErr }) => {
        if (termsErr) console.error("accept-terms failed", termsErr);
      });
    }

    setLoading(false);

    // Se a confirmação de email estiver ATIVADA no Supabase, o usuário é criado mas a sessão vem vazia
    if (signUpData.user && !signUpData.session) {
      toast.success("Conta criada com sucesso! Por favor, verifique sua caixa de entrada para confirmar o email.");
      navigate({ to: "/login" });
      return;
    }

    toast.success(t("auth.workspaceCreated"));
    navigate({ to: "/dashboard" });
  };

  const passwordsMatch = password.length > 0 && password === passwordConfirm;
  const submitDisabled =
    loading ||
    !passwordEval.allValid ||
    !passwordsMatch ||
    captchaAnswer.length === 0 ||
    !acceptedTerms ||
    registrationOpen === false;

  if (registrationOpen === false) {
    return (
      <div
        className="relative flex min-h-screen items-center justify-center px-4 py-8"
        style={{ background: "var(--gradient-subtle)" }}
      >
        <div className="absolute right-3 top-3 z-10 flex items-center gap-1 sm:right-4 sm:top-4">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
        <Card className="w-full max-w-md p-8 text-center shadow-[var(--shadow-lg)]">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <span className="text-xl font-bold">×</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {t("auth.registrationDisabledTitle")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("auth.registrationDisabledDesc")}
          </p>
          <div className="mt-6">
            <Link
              to="/login"
              className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-[var(--shadow-sm)] transition-all hover:bg-primary/90 hover:shadow-[var(--shadow-md)]"
            >
              {t("auth.goToLogin")}
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <AuthLayout
      title={t("auth.createWorkspace")}
      subtitle={t("auth.freeSignup")}
      footer={
        <>
          {t("auth.hasAccount")}{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            {t("auth.signIn")}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label>Eu quero…</Label>
          <RadioGroup value={kind} onValueChange={(v) => setKind(v as "client" | "professional")} className="grid grid-cols-2 gap-2">
            <label htmlFor="kind-client" className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 transition-colors ${kind === "client" ? "border-primary bg-primary-soft" : "border-border"}`}>
              <RadioGroupItem id="kind-client" value="client" className="mt-0.5" />
              <span><span className="block text-sm font-medium">Contratar serviço</span><span className="block text-xs text-muted-foreground">Sou cliente</span></span>
            </label>
            <label htmlFor="kind-pro" className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 transition-colors ${kind === "professional" ? "border-primary bg-primary-soft" : "border-border"}`}>
              <RadioGroupItem id="kind-pro" value="professional" className="mt-0.5" />
              <span><span className="block text-sm font-medium">Oferecer serviços</span><span className="block text-xs text-muted-foreground">Sou profissional</span></span>
            </label>
          </RadioGroup>
        </div>
        <div className="space-y-2">
          <Label htmlFor="name">{t("auth.fullName")}</Label>
          <Input
            id="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t("auth.fullNamePlaceholder")}
            maxLength={120}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">{t("auth.email")}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("auth.emailPlaceholder")}
            maxLength={254}
          />
        </div>

        <PasswordInput value={password} onChange={setPassword} />

        <PasswordConfirmInput
          value={passwordConfirm}
          onChange={setPasswordConfirm}
          compareTo={password}
          disabled={loading}
        />

        <HumanCheck
          value={captchaAnswer}
          onChange={setCaptchaAnswer}
          onChallengeChange={(c) => {
            challengeRef.current = c;
          }}
          disabled={loading}
        />

        <div className="flex items-start gap-3 rounded-lg border border-border/60 bg-muted/30 p-3.5">
          <Checkbox
            id="accept-terms"
            checked={acceptedTerms}
            onCheckedChange={(c) => setAcceptedTerms(c === true)}
            disabled={loading}
            className="mt-0.5"
          />
          <Label
            htmlFor="accept-terms"
            className="cursor-pointer text-xs font-normal leading-relaxed text-muted-foreground"
          >
            <Trans
              i18nKey="auth.termsAccept"
              components={{
                terms: (
                  <Link
                    to="/terms"
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  />
                ),
                privacy: (
                  <Link
                    to="/privacy"
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  />
                ),
              }}
            />
          </Label>
        </div>

        <Button
          type="submit"
          variant="premium"
          size="lg"
          className="w-full"
          disabled={submitDisabled}
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("auth.creating")}
            </>
          ) : (
            t("auth.createWorkspace")
          )}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {t("auth.blockedPasswords")}
        </p>
      </form>
    </AuthLayout>
  );
}
