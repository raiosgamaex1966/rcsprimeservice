import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Search, MapPin, Plus, MessageCircle, Mail, ClipboardList, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DataPagination } from "@/components/DataPagination";
import { PublicHeader, PublicFooter } from "@/routes/index";
import { callFn } from "@/lib/api";
import { useAuth } from "@/auth/AuthProvider";
import { getCategoryIcon } from "@/lib/category-icons";
import { breadcrumbJsonLd, buildSeo } from "@/lib/seo";
import type { Category } from "@/lib/types";

type JobItem = {
  id: string;
  title: string;
  description: string;
  city: string | null;
  state: string | null;
  job_type: string;
  contact_whatsapp: string | null;
  contact_email: string | null;
  created_at: string;
  category_id: string | null;
  categories?: { name: string; slug: string; icon?: string | null } | null;
};

const BR_STATES = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

const seo = buildSeo({
  title: "Pedidos em aberto — RCS Prime Service",
  description:
    "Veja pedidos de serviços publicados por clientes e entre em contato direto pelo WhatsApp no RCS Prime Service.",
  path: "/pedidos",
});

const breadcrumb = breadcrumbJsonLd([
  { name: "Início", path: "/" },
  { name: "Pedidos em aberto", path: "/pedidos" },
]);

type PedidosSearch = {
  q?: string;
  city?: string;
  state?: string;
  category?: string;
  page?: number;
};

export const Route = createFileRoute("/pedidos")({
  head: () => ({
    meta: seo.meta,
    links: seo.links,
    scripts: [{ type: "application/ld+json", children: JSON.stringify(breadcrumb) }],
  }),
  validateSearch: (s: Record<string, unknown>): PedidosSearch => {
    const rawPage = Number(s.page);
    return {
      q: typeof s.q === "string" ? s.q : undefined,
      city: typeof s.city === "string" ? s.city : undefined,
      state: typeof s.state === "string" ? s.state : undefined,
      category: typeof s.category === "string" ? s.category : undefined,
      page: Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : undefined,
    };
  },
  component: PedidosPage,
});

function PedidosPage() {
  const initial = Route.useSearch();
  const navigate = useNavigate({ from: "/pedidos" });
  const [search, setSearch] = useState(initial.q ?? "");
  const [city, setCity] = useState(initial.city ?? "");
  const [stateUf, setStateUf] = useState(initial.state ?? "");
  const [category, setCategory] = useState(initial.category ?? "");
  const [page, setPage] = useState(initial.page ?? 1);
  const [pageSize, setPageSize] = useState(12);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rows, setRows] = useState<JobItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    callFn<{ rows: Category[] }>("categories-list").then((r) => setCategories(r.data?.rows ?? []));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      navigate({
        search: {
          q: search || undefined,
          city: city || undefined,
          state: stateUf || undefined,
          category: category || undefined,
          page: page > 1 ? page : undefined,
        },
        replace: true,
      });
    }, 300);
    return () => clearTimeout(t);
  }, [search, city, stateUf, category, page, navigate]);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      setLoading(true);
      const r = await callFn<{ rows: JobItem[]; total: number }>("jobs-list", {
        search: search || undefined,
        city: city || undefined,
        state: stateUf || undefined,
        categorySlug: category || undefined,
        type: "service",
        page,
        pageSize,
      });
      if (!alive) return;
      setRows(r.data?.rows ?? []);
      setTotal(r.data?.total ?? 0);
      setLoading(false);
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [search, city, stateUf, category, page, pageSize, reloadTick]);

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />

      <div className="border-b border-border bg-muted/30">
        <div className="mx-auto w-full max-w-6xl px-4 py-8">
          <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <Badge variant="outline" className="mb-2 border-primary/20 bg-primary/5 text-primary">
                Mural de oportunidades
              </Badge>
              <h1 className="text-3xl font-bold tracking-tight">Pedidos em aberto</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Clientes publicam o serviço que precisam e profissionais interessados entram em
                contato direto.
              </p>
            </div>
            <CreateJobDialog
              categories={categories}
              onCreated={() => {
                setPage(1);
                setReloadTick((x) => x + 1);
              }}
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-card px-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Ex: troca de disjuntor, pintura, vazamento…"
                className="border-0 shadow-none focus-visible:ring-0"
              />
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 sm:w-52">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <Input
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setPage(1);
                }}
                placeholder="Cidade"
                className="border-0 shadow-none focus-visible:ring-0"
              />
            </div>
            <Select
              value={stateUf || "all"}
              onValueChange={(v) => {
                setStateUf(v === "all" ? "" : v);
                setPage(1);
              }}
            >
              <SelectTrigger className="sm:w-28">
                <SelectValue placeholder="UF" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos UF</SelectItem>
                {BR_STATES.map((uf) => (
                  <SelectItem key={uf} value={uf}>
                    {uf}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={category || "all"}
              onValueChange={(v) => {
                setCategory(v === "all" ? "" : v);
                setPage(1);
              }}
            >
              <SelectTrigger className="sm:w-56">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {categories.map((c) => {
                  const Icon = getCategoryIcon(c.icon);
                  return (
                    <SelectItem key={c.id} value={c.slug}>
                      <span className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-primary" />
                        {c.name}
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 py-10">
        <div className="mb-6 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {loading
              ? "Carregando pedidos…"
              : total === 0
                ? "Nenhum pedido em aberto"
                : total === 1
                  ? "1 pedido em aberto"
                  : `${total.toLocaleString("pt-BR")} pedidos em aberto`}
          </p>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-[240px] w-full rounded-xl" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/60 bg-card p-16 text-center shadow-sm">
            <ClipboardList className="mx-auto mb-4 h-12 w-12 text-muted-foreground/40" />
            <h3 className="text-xl font-bold">Nenhum pedido encontrado</h3>
            <p className="mt-2 text-base text-muted-foreground">
              Seja o primeiro a publicar um pedido ou remova os filtros da busca.
            </p>
            {(search || city || stateUf || category) && (
              <Button
                variant="outline"
                className="mt-6"
                onClick={() => {
                  setSearch("");
                  setCity("");
                  setStateUf("");
                  setCategory("");
                  setPage(1);
                }}
              >
                Limpar filtros
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {rows.map((job) => {
                const Icon = getCategoryIcon(job.categories?.icon);
                const wppDigits = job.contact_whatsapp?.replace(/\D/g, "") ?? "";
                const wppLink = wppDigits
                  ? `https://wa.me/${wppDigits.startsWith("55") ? wppDigits : `55${wppDigits}`}?text=${encodeURIComponent(
                      `Olá! Vi seu pedido "${job.title}" no RCS Prime Service e gostaria de enviar um orçamento.`,
                    )}`
                  : null;
                return (
                  <Card
                    key={job.id}
                    className="flex h-full flex-col justify-between border-border/40 p-6 shadow-sm transition-all hover:border-primary/30 hover:shadow-md"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <Badge
                          variant="secondary"
                          className="gap-1.5 bg-primary/10 text-primary hover:bg-primary/15"
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {job.categories?.name ?? "Serviço geral"}
                        </Badge>
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {new Date(job.created_at).toLocaleDateString("pt-BR")}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold leading-snug text-foreground">
                        {job.title}
                      </h3>

                      {(job.city || job.state) && (
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5" />
                          {[job.city, job.state].filter(Boolean).join(" - ")}
                        </p>
                      )}

                      <p className="mt-3 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                        {job.description}
                      </p>
                    </div>

                    <div className="mt-6 flex gap-2 border-t border-border/40 pt-4">
                      {wppLink ? (
                        <a
                          href={wppLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1"
                        >
                          <Button className="w-full bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
                            <MessageCircle className="mr-2 h-4 w-4" />
                            Responder no WhatsApp
                          </Button>
                        </a>
                      ) : job.contact_email ? (
                        <a
                          href={`mailto:${job.contact_email}?subject=${encodeURIComponent(
                            `Orçamento: ${job.title}`,
                          )}`}
                          className="flex-1"
                        >
                          <Button variant="outline" className="w-full">
                            <Mail className="mr-2 h-4 w-4" />
                            Responder por e-mail
                          </Button>
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">Contato não informado</span>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>

            <DataPagination
              className="mt-8"
              page={page}
              pageSize={pageSize}
              total={total}
              pageSizeOptions={[12, 24, 48]}
              onPageChange={(next) => {
                setPage(next);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              itemLabel={{ singular: "pedido", plural: "pedidos" }}
            />
          </>
        )}
      </div>

      <PublicFooter />
    </div>
  );
}

function CreateJobDialog({
  categories,
  onCreated,
}: {
  categories: Category[];
  onCreated: () => void;
}) {
  const { session, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [city, setCity] = useState("");
  const [stateUf, setStateUf] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.email && !email) setEmail(user.email);
  }, [user?.email, email]);

  const submit = async () => {
    if (title.trim().length < 4) {
      toast.error("Informe um título claro para o serviço.");
      return;
    }
    if (description.trim().length < 10) {
      toast.error("Descreva o que você precisa (mín. 10 caracteres).");
      return;
    }
    if (!whatsapp.trim() && !email.trim()) {
      toast.error("Informe seu WhatsApp ou e-mail para os profissionais responderem.");
      return;
    }

    setSaving(true);
    const res = await callFn("jobs-create", {
      title: title.trim(),
      description: description.trim(),
      job_type: "service",
      category_id: categoryId || null,
      city: city.trim() || null,
      state: stateUf || null,
      contact_whatsapp: whatsapp.trim() || null,
      contact_email: email.trim() || null,
    });
    setSaving(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success("Pedido publicado! Profissionais da região já podem entrar em contato.");
    setOpen(false);
    setTitle("");
    setDescription("");
    setCategoryId("");
    onCreated();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 shadow-sm">
          <Plus className="h-4 w-4" />
          Publicar pedido
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Publicar pedido de serviço</DialogTitle>
          <DialogDescription>
            Descreva o que você precisa e receba contatos de profissionais interessados.
          </DialogDescription>
        </DialogHeader>

        {!session ? (
          <div className="space-y-4 py-4 text-center">
            <p className="text-sm text-muted-foreground">
              Para publicar um pedido com segurança, entre na sua conta ou cadastre-se grátis.
            </p>
            <div className="flex justify-center gap-3">
              <Link to="/login">
                <Button variant="outline">Entrar</Button>
              </Link>
              <Link to="/signup">
                <Button>Criar conta</Button>
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <div>
                <Label>Título do pedido *</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Preciso de eletricista para instalar chuveiro"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Categoria</Label>
                  <Select
                    value={categoryId || "none"}
                    onValueChange={(v) => setCategoryId(v === "none" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Serviço geral</SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>WhatsApp para contato *</Label>
                  <Input
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="(11) 99999-9999"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Label>Cidade</Label>
                  <Input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ex: São Paulo"
                  />
                </div>
                <div>
                  <Label>UF</Label>
                  <Select
                    value={stateUf || "none"}
                    onValueChange={(v) => setStateUf(v === "none" ? "" : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="UF" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">—</SelectItem>
                      {BR_STATES.map((uf) => (
                        <SelectItem key={uf} value={uf}>
                          {uf}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>E-mail (opcional)</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <Label>Detalhes do serviço *</Label>
                <Textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Informe o que precisa ser feito, bairro e melhor horário…"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={submit} disabled={saving}>
                {saving ? "Publicando…" : "Publicar pedido"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
