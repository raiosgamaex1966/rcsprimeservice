import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MapPin, MessageCircle, Star, Briefcase, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { callFn } from "@/lib/api";
import type { Professional, ProfessionalReview } from "@/lib/types";
import { PublicHeader, PublicFooter } from "@/routes/index";
import { MapEmbed, extractMapSrc } from "@/components/MapEmbed";
import { StarRating } from "@/components/StarRating";
import { useAuth } from "@/auth/AuthProvider";
import { fetchReviewsSWR, prefetchReviews, peekReviews } from "@/lib/reviewsCache";
import { buildSeo, SITE_URL, breadcrumbJsonLd } from "@/lib/seo";

const baseSeo = buildSeo({
  title: "Perfil do profissional — RCS Prime ProService",
  description:
    "Veja o perfil, avaliações e contato direto via WhatsApp do profissional. Solicite seu orçamento sem compromisso.",
  path: "/profissional",
  type: "profile",
});

export const Route = createFileRoute("/profissional/$id")({
  loader: async ({ params }): Promise<{ pro: Professional | null }> => {
    try {
      const res = await callFn<Professional>("professionals-get", { id: params.id });
      return { pro: res.data ?? null };
    } catch {
      return { pro: null };
    }
  },
  head: ({ loaderData, params }) => {
    const pro = loaderData?.pro;
    const cat = (pro as (Professional & { categories?: { name?: string } }) | null)?.categories
      ?.name;
    const seo = pro
      ? buildSeo({
          title: `${pro.display_name}${cat ? ` — ${cat}` : ""} | RCS Prime ProService`,
          description:
            pro.headline || pro.bio || `Profissional ${cat ?? ""} em ${pro.city ?? "sua região"}.`,
          path: `/profissional/${params.id}`,
          image: pro.avatar_url ?? undefined,
          type: "profile",
        })
      : {
          ...baseSeo,
          links: [{ rel: "canonical", href: `${SITE_URL}/profissional/${params.id}` }],
        };

    const scripts: Array<{ type: string; children: string }> = [
      {
        type: "application/ld+json",
        children: JSON.stringify(
          breadcrumbJsonLd([
            { name: "Início", path: "/" },
            { name: "Buscar profissionais", path: "/buscar" },
            { name: pro?.display_name ?? "Perfil", path: `/profissional/${params.id}` },
          ]),
        ),
      },
    ];

    if (pro) {
      const personLd: Record<string, unknown> = {
        "@context": "https://schema.org",
        "@type": "Person",
        name: pro.display_name,
        url: `${SITE_URL}/profissional/${pro.id}`,
        image: pro.avatar_url ?? undefined,
        jobTitle: pro.headline ?? cat ?? "Profissional autônomo",
        description: pro.bio ?? undefined,
        address: pro.city
          ? {
              "@type": "PostalAddress",
              addressLocality: pro.city,
              addressRegion: pro.state,
              addressCountry: "BR",
            }
          : undefined,
      };
      if (pro.rating_count > 0) {
        personLd.aggregateRating = {
          "@type": "AggregateRating",
          ratingValue: pro.rating_avg,
          reviewCount: pro.rating_count,
          bestRating: 5,
          worstRating: 1,
        };
      }
      scripts.push({ type: "application/ld+json", children: JSON.stringify(personLd) });
    }

    return { meta: seo.meta, links: seo.links, scripts };
  },
  component: ProfessionalDetail,
});

function ProfessionalDetail() {
  const { id } = Route.useParams();
  const loaderData = Route.useLoaderData();
  const [pro, setPro] = useState<Professional | null>(loaderData?.pro ?? null);
  const [loading, setLoading] = useState(!loaderData?.pro);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    callFn<Professional>("professionals-get", { id }).then((r) => {
      if (!alive) return;
      setPro(r.data);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  // SEO dinâmico no client: atualiza title/description/og e injeta JSON-LD
  // Person+LocalBusiness com rating real assim que o profissional carrega.
  useEffect(() => {
    if (!pro || typeof document === "undefined") return;
    const proUrl = `${SITE_URL}/profissional/${pro.id}`;
    const cat = (pro as Professional & { categories?: { name?: string } }).categories?.name;
    const title = `${pro.display_name}${cat ? ` — ${cat}` : ""} | RCS Prime ProService`.slice(
      0,
      60,
    );
    const desc = (
      pro.headline ||
      pro.bio ||
      `Profissional ${cat ?? ""} em ${pro.city ?? "sua região"}.`
    ).slice(0, 160);

    document.title = title;
    const set = (selector: string, attr: string, value: string) => {
      let el = document.head.querySelector<HTMLElement>(selector);
      if (!el) {
        el = document.createElement("meta");
        const [, key, val] = selector.match(/\[(.+?)="(.+?)"\]/) ?? [];
        if (key && val) el.setAttribute(key, val);
        document.head.appendChild(el);
      }
      el.setAttribute(attr, value);
    };
    set('meta[name="description"]', "content", desc);
    set('meta[property="og:title"]', "content", title);
    set('meta[property="og:description"]', "content", desc);
    set('meta[property="og:url"]', "content", proUrl);
    set('meta[name="twitter:title"]', "content", title);
    set('meta[name="twitter:description"]', "content", desc);
    if (pro.avatar_url) {
      set('meta[property="og:image"]', "content", pro.avatar_url);
      set('meta[name="twitter:image"]', "content", pro.avatar_url);
    }

    const jsonLd: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "Person",
      name: pro.display_name,
      url: proUrl,
      image: pro.avatar_url ?? undefined,
      jobTitle: pro.headline ?? cat ?? "Profissional autônomo",
      description: pro.bio ?? undefined,
      address: pro.city
        ? {
            "@type": "PostalAddress",
            addressLocality: pro.city,
            addressRegion: pro.state,
            addressCountry: "BR",
          }
        : undefined,
    };
    if (pro.rating_count > 0) {
      jsonLd.aggregateRating = {
        "@type": "AggregateRating",
        ratingValue: pro.rating_avg,
        reviewCount: pro.rating_count,
        bestRating: 5,
        worstRating: 1,
      };
    }

    const existing = document.getElementById("ld-pro");
    if (existing) existing.remove();
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.id = "ld-pro";
    script.text = JSON.stringify(jsonLd);
    document.head.appendChild(script);

    return () => {
      document.getElementById("ld-pro")?.remove();
    };
  }, [pro]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!pro) {
    return (
      <div className="min-h-screen bg-background">
        <PublicHeader />
        <div className="mx-auto max-w-2xl px-4 py-20 text-center">
          <h1 className="text-2xl font-bold">Profissional não encontrado</h1>
          <Link to="/buscar">
            <Button className="mt-4">Voltar à busca</Button>
          </Link>
        </div>
      </div>
    );
  }

  const wppLink = pro.whatsapp
    ? `https://wa.me/${pro.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Olá ${pro.display_name}, vi seu perfil no RCS Prime ProService.`)}`
    : null;

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        <Card className="overflow-hidden p-8 border-border/40 shadow-sm">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary/10 text-3xl font-bold text-primary border border-primary/20">
              {pro.avatar_url ? (
                <img src={pro.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                pro.display_name.charAt(0)
              )}
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-bold">{pro.display_name}</h1>
                {pro.is_featured && <Badge>Destaque</Badge>}
                {pro.is_online && (
                  <Badge variant="outline" className="border-success text-success">
                    Online
                  </Badge>
                )}
              </div>
              {pro.categories?.name && (
                <p className="mt-1 text-lg text-primary">{pro.categories.name}</p>
              )}
              {pro.headline && <p className="mt-2 text-muted-foreground">{pro.headline}</p>}
              <div className="mt-4 flex flex-wrap gap-4 text-sm text-muted-foreground">
                {(pro.city || pro.state) && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />{" "}
                    {[pro.city, pro.state].filter(Boolean).join(" - ")}
                  </span>
                )}
                {pro.years_experience != null && (
                  <span className="flex items-center gap-1">
                    <Briefcase className="h-4 w-4" /> {pro.years_experience} anos de experiência
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Star className="h-4 w-4" /> {pro.rating_avg.toFixed(1)} ({pro.rating_count})
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {wppLink && (
              <a href={wppLink} target="_blank" rel="noopener noreferrer">
                <Button className="bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
                  <MessageCircle className="mr-2 h-4 w-4" /> WhatsApp
                </Button>
              </a>
            )}
            <QuoteDialog
              professionalId={pro.id}
              professionalName={pro.display_name}
              open={open}
              setOpen={setOpen}
            />
          </div>
        </Card>

        {pro.bio && (
          <Card className="mt-6 p-8 border-border/40 shadow-sm">
            <h2 className="mb-3 text-lg font-semibold">Sobre o profissional</h2>
            <p className="whitespace-pre-line text-muted-foreground">{pro.bio}</p>
          </Card>
        )}

        {extractMapSrc(pro.map_embed_url) && (
          <Card className="mt-6 overflow-hidden p-0 border-border/40 shadow-sm">
            <div className="flex items-center gap-2 border-b border-border px-6 py-4">
              <MapPin className="h-4 w-4 text-primary" />
              <h2 className="text-lg font-semibold">Localização</h2>
            </div>
            <MapEmbed value={pro.map_embed_url} title={`Localização de ${pro.display_name}`} />
          </Card>
        )}

        <ReviewsSection
          professionalId={pro.id}
          ratingAvg={pro.rating_avg}
          ratingCount={pro.rating_count}
        />
      </div>
      <PublicFooter />
    </div>
  );
}

function ReviewsSection({
  professionalId,
  ratingAvg,
  ratingCount,
}: {
  professionalId: string;
  ratingAvg: number;
  ratingCount: number;
}) {
  const pageSize = 5;
  const [page, setPage] = useState(1);
  const initial = peekReviews(professionalId, 1, pageSize);
  const [reviews, setReviews] = useState<ProfessionalReview[]>(initial?.data.rows ?? []);
  const [total, setTotal] = useState(initial?.data.total ?? 0);
  const [loading, setLoading] = useState(!initial);
  const [revalidating, setRevalidating] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const cached = peekReviews(professionalId, page, pageSize);
    if (cached) {
      // SWR: mostra imediatamente o que temos (mesmo stale)
      setReviews(cached.data.rows);
      setTotal(cached.data.total);
      setLoading(false);
      setRevalidating(cached.isStale);
    } else {
      setLoading(true);
      setRevalidating(false);
    }

    fetchReviewsSWR(professionalId, page, pageSize, {
      signal: controller.signal,
      onCached: (c) => {
        setReviews(c.data.rows);
        setTotal(c.data.total);
        setLoading(false);
        setRevalidating(c.isStale);
      },
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        setReviews(data.rows);
        setTotal(data.total);
        setLoading(false);
        setRevalidating(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if ((err as { name?: string })?.name === "AbortError") return;
        setLoading(false);
        setRevalidating(false);
      });

    return () => controller.abort();
  }, [professionalId, page]);

  // Prefetch da próxima página
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    if (page < totalPages) {
      prefetchReviews(professionalId, page + 1, pageSize);
    }
  }, [professionalId, page, totalPages]);

  return (
    <Card className="mt-6 p-8 border-border/40 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Avaliações</h2>
          <div className="mt-1 flex items-center gap-2">
            <StarRating value={ratingAvg} readOnly size="sm" />
            <span className="text-sm text-muted-foreground">
              {ratingAvg.toFixed(1)} · {ratingCount}{" "}
              {ratingCount === 1 ? "avaliação" : "avaliações"}
            </span>
          </div>
        </div>
        {revalidating && !loading && (
          <span className="text-xs text-muted-foreground">Atualizando…</span>
        )}
      </div>

      {loading ? (
        <div className="py-8 text-center text-sm text-muted-foreground">Carregando…</div>
      ) : reviews.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Este profissional ainda não recebeu avaliações.
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-lg border border-border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 border border-primary/20 text-sm font-semibold text-primary">
                    {r.author_avatar ? (
                      <img src={r.author_avatar} alt="" className="h-full w-full object-cover" />
                    ) : (
                      (r.author_name || "C").charAt(0).toUpperCase()
                    )}
                  </div>
                  <div>
                    <p className="font-medium">{r.author_name || "Cliente"}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                </div>
                <StarRating value={r.rating} readOnly size="sm" />
              </div>
              {r.comment && (
                <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">
                  {r.comment}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Anterior
          </Button>
          <span className="text-sm text-muted-foreground">
            Página {page} de {totalPages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Próxima
          </Button>
        </div>
      )}
    </Card>
  );
}

function QuoteDialog({
  professionalId,
  professionalName,
  open,
  setOpen,
}: {
  professionalId: string;
  professionalName: string;
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const { user, profile } = useAuth();
  const [name, setName] = useState(profile?.fullName || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    if (name.trim().length < 2) {
      toast.error("Informe seu nome");
      return;
    }
    if (message.trim().length < 5) {
      toast.error("Descreva o serviço (mín. 5 caracteres)");
      return;
    }
    setSending(true);
    const res = await callFn("quotes-create", {
      professional_id: professionalId,
      client_name: name.trim(),
      client_email: email.trim() || null,
      client_phone: phone.trim() || null,
      message: message.trim(),
      ...(website ? { website } : {}),
    });
    setSending(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Pedido enviado! O profissional vai entrar em contato.");
    setOpen(false);
    setMessage("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Mail className="mr-2 h-4 w-4" /> Solicitar orçamento
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Solicitar orçamento para {professionalName}</DialogTitle>
          <DialogDescription>Preencha os dados e descreva o serviço.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Seu nome</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <Label>WhatsApp</Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(11) 99999-9999"
              />
            </div>
          </div>
          <div>
            <Label>Descreva o serviço</Label>
            <Textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Ex: preciso trocar o chuveiro do banheiro…"
            />
          </div>
          <div className="sr-only" aria-hidden="true">
            <Label htmlFor="quote-website">Website</Label>
            <Input
              id="quote-website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={sending}>
            {sending ? "Enviando…" : "Enviar pedido"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
