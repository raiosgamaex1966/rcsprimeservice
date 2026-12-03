import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Building,
  Hash,
  Home,
  IdCard,
  Calendar,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useIBGEStates, useIBGECities } from "@/hooks/useIBGE";
import { useViaCEP, type ViaCEPResult } from "@/hooks/useViaCEP";
import { masks, isValidCPF, isValidEmail } from "@/lib/masks";
import { callFn } from "@/lib/api";
import { translateError } from "@/lib/errors";
import { buildSeo } from "@/lib/seo";

const seo = buildSeo({
  title: "Cadastro de cliente — RCS Prime ProService",
  description: "Cadastro de cliente com preenchimento automático via CEP e seleção de estado/cidade.",
  path: "/_authenticated/cadastro-cliente",
});

export const Route = createFileRoute("/_authenticated/cadastro-cliente")({
  head: () => ({ meta: seo.meta, links: seo.links }),
  component: CustomerSignupPage,
});

type Form = {
  full_name: string;
  cpf: string;
  email: string;
  phone: string;
  birth_date: string;
  cep: string;
  state: string;
  city: string;
  neighborhood: string;
  street: string;
  number: string;
  complement: string;
};

const empty: Form = {
  full_name: "",
  cpf: "",
  email: "",
  phone: "",
  birth_date: "",
  cep: "",
  state: "",
  city: "",
  neighborhood: "",
  street: "",
  number: "",
  complement: "",
};

function CustomerSignupPage() {
  const [form, setForm] = useState<Form>(empty);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [autoFilled, setAutoFilled] = useState<Set<string>>(new Set());

  const { states, loading: statesLoading } = useIBGEStates();
  const { cities, loading: citiesLoading } = useIBGECities(form.state);

  const set = <K extends keyof Form>(k: K, v: Form[K]) =>
    setForm((p) => ({ ...p, [k]: v }));

  // Load existing customer (prefill if user has one)
  useEffect(() => {
    callFn<Form | null>("customers-me").then((r) => {
      if (r.data) {
        const d = r.data as Form;
        setForm({
          full_name: d.full_name ?? "",
          cpf: masks.cpf(d.cpf ?? ""),
          email: d.email ?? "",
          phone: masks.phone(d.phone ?? ""),
          birth_date: d.birth_date ?? "",
          cep: masks.cep(d.cep ?? ""),
          state: d.state ?? "",
          city: d.city ?? "",
          neighborhood: d.neighborhood ?? "",
          street: d.street ?? "",
          number: d.number ?? "",
          complement: d.complement ?? "",
        });
      }
      setLoadingExisting(false);
    });
  }, []);

  const onCepResult = useCallback((r: ViaCEPResult | null) => {
    if (!r) {
      toast.error("CEP não encontrado");
      return;
    }
    setForm((p) => ({
      ...p,
      state: r.uf || p.state,
      city: r.localidade || p.city,
      neighborhood: r.bairro || p.neighborhood,
      street: r.logradouro || p.street,
    }));
    setAutoFilled(new Set(["state", "city", "neighborhood", "street"]));
  }, []);

  const { loading: cepLoading } = useViaCEP(form.cep, onCepResult);

  // Errors
  const errors: Partial<Record<keyof Form, string>> = {};
  if (!form.full_name.trim() || form.full_name.trim().length < 3)
    errors.full_name = "Mínimo 3 caracteres";
  if (!isValidCPF(form.cpf)) errors.cpf = "CPF inválido";
  if (!isValidEmail(form.email)) errors.email = "E-mail inválido";
  if (form.phone.replace(/\D/g, "").length < 10) errors.phone = "Telefone inválido";
  if (form.cep.replace(/\D/g, "").length !== 8) errors.cep = "CEP deve ter 8 dígitos";
  if (!form.state) errors.state = "Selecione um estado";
  if (!form.city) errors.city = "Selecione uma cidade";
  if (!form.neighborhood.trim()) errors.neighborhood = "Bairro obrigatório";
  if (!form.street.trim()) errors.street = "Rua obrigatória";
  if (!form.number.trim()) errors.number = "Número obrigatório";

  const valid = Object.keys(errors).length === 0;

  const fieldErr = (k: keyof Form) => (touched[k] && errors[k] ? errors[k] : null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(
      Object.keys(form).reduce((a, k) => ({ ...a, [k]: true }), {} as Record<string, boolean>),
    );
    if (!valid) {
      toast.error("Verifique os campos do formulário");
      return;
    }
    setSubmitting(true);
    const r = await callFn("customers-create", {
      full_name: form.full_name,
      cpf: form.cpf,
      email: form.email,
      phone: form.phone,
      birth_date: form.birth_date || null,
      cep: form.cep,
      state: form.state,
      city: form.city,
      neighborhood: form.neighborhood,
      street: form.street,
      number: form.number,
      complement: form.complement || null,
    });
    setSubmitting(false);
    if (r.error) {
      toast.error(translateError(r.errorPayload ?? r.error));
      return;
    }
    toast.success("Cadastro salvo com sucesso!");
  };

  // When state changes manually, reset city if not in IBGE list yet (avoid mismatch from autofill)
  const onStateChange = (v: string) => {
    setForm((p) => ({ ...p, state: v, city: "" }));
    setAutoFilled((s) => {
      const n = new Set(s);
      n.delete("state");
      n.delete("city");
      return n;
    });
  };

  if (loadingExisting) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 p-6">
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Cadastro de cliente</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Preencha seus dados para solicitar serviços. O endereço é completado automaticamente pelo CEP.
        </p>
      </div>

      <form onSubmit={submit} className="space-y-6" noValidate>
        {/* Dados Pessoais */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="h-5 w-5 text-primary" /> Dados pessoais
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Nome completo *" error={fieldErr("full_name")}>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={form.full_name}
                  onChange={(e) => set("full_name", e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, full_name: true }))}
                  placeholder="Seu nome completo"
                  maxLength={120}
                />
              </div>
            </Field>

            <Field label="CPF *" error={fieldErr("cpf")}>
              <div className="relative">
                <IdCard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={form.cpf}
                  onChange={(e) => set("cpf", masks.cpf(e.target.value))}
                  onBlur={() => setTouched((t) => ({ ...t, cpf: true }))}
                  placeholder="000.000.000-00"
                  inputMode="numeric"
                />
              </div>
            </Field>

            <Field label="E-mail *" error={fieldErr("email")}>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="email"
                  className="pl-9"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  placeholder="email@dominio.com"
                />
              </div>
            </Field>

            <Field label="Telefone / WhatsApp *" error={fieldErr("phone")}>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={form.phone}
                  onChange={(e) => set("phone", masks.phone(e.target.value))}
                  onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                  placeholder="(00) 00000-0000"
                  inputMode="tel"
                />
              </div>
            </Field>

            <Field label="Data de nascimento">
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="date"
                  className="pl-9"
                  value={form.birth_date}
                  onChange={(e) => set("birth_date", e.target.value)}
                />
              </div>
            </Field>
          </CardContent>
        </Card>

        {/* Endereço */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MapPin className="h-5 w-5 text-primary" /> Endereço
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="CEP *" error={fieldErr("cep")} hint={cepLoading ? "Buscando endereço…" : undefined}>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={form.cep}
                  onChange={(e) => set("cep", masks.cep(e.target.value))}
                  onBlur={() => setTouched((t) => ({ ...t, cep: true }))}
                  placeholder="00000-000"
                  inputMode="numeric"
                />
                {cepLoading && (
                  <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                )}
              </div>
            </Field>

            <Field label="Estado (UF) *" error={fieldErr("state")}>
              {statesLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <Select value={form.state} onValueChange={onStateChange} disabled={cepLoading}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {states.map((s) => (
                      <SelectItem key={s.id} value={s.sigla}>
                        {s.nome} ({s.sigla})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>

            <Field
              label="Cidade *"
              error={fieldErr("city")}
              hint={citiesLoading ? "Carregando cidades…" : undefined}
            >
              {citiesLoading ? (
                <Skeleton className="h-10 w-full" />
              ) : (
                <Select
                  value={form.city}
                  onValueChange={(v) => set("city", v)}
                  disabled={!form.state || cepLoading}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={form.state ? "Selecione a cidade" : "Escolha o estado primeiro"} />
                  </SelectTrigger>
                  <SelectContent>
                    {/* Include autofilled city even if not in IBGE list yet (race) */}
                    {form.city && !cities.some((c) => c.nome === form.city) && (
                      <SelectItem value={form.city}>{form.city}</SelectItem>
                    )}
                    {cities.map((c) => (
                      <SelectItem key={c.id} value={c.nome}>
                        {c.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>

            <Field label="Bairro *" error={fieldErr("neighborhood")}>
              <div className="relative">
                <Building className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={form.neighborhood}
                  onChange={(e) => set("neighborhood", e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, neighborhood: true }))}
                  placeholder="Bairro"
                />
                {autoFilled.has("neighborhood") && (
                  <CheckCircle2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-success" />
                )}
              </div>
            </Field>

            <Field label="Logradouro / Rua *" error={fieldErr("street")}>
              <div className="relative">
                <Home className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={form.street}
                  onChange={(e) => set("street", e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, street: true }))}
                  placeholder="Rua, avenida…"
                />
                {autoFilled.has("street") && (
                  <CheckCircle2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-success" />
                )}
              </div>
            </Field>

            <Field label="Número *" error={fieldErr("number")}>
              <div className="relative">
                <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={form.number}
                  onChange={(e) => set("number", e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, number: true }))}
                  placeholder="123"
                />
              </div>
            </Field>

            <Field label="Complemento">
              <Input
                value={form.complement}
                onChange={(e) => set("complement", e.target.value)}
                placeholder="Apto, bloco…"
              />
            </Field>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button type="submit" size="lg" disabled={!valid || submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Salvando…
              </>
            ) : (
              "Salvar cadastro"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm">{label}</Label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
