import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Search,
  MapPin,
  Wrench,
  Star,
  MessageCircle,
  Briefcase,
  ShieldCheck,
  ArrowUp,
  LayoutDashboard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { Category, Professional } from "@/lib/types";
import { buildSeo, softwareApplicationJsonLd } from "@/lib/seo";
import { getCategoryIcon } from "@/lib/category-icons";
import { fetchSWR } from "@/lib/swrCache";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { useAuth } from "@/auth/AuthProvider";

const seo = buildSeo({
  title: "RCS Prime Service — Profissionais de confiança perto de você",
  description:
    "Pedreiros, eletricistas, encanadores, pintores e serviços no RCS Prime Service. Fale direto pelo WhatsApp, com avaliações reais e sem taxas.",
  path: "/",
  fullSnippet: true,
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: seo.meta,
    links: seo.links,
    scripts: [{ type: "application/ld+json", children: JSON.stringify(softwareApplicationJsonLd) }],
  }),
  component: LandingPage,
});

// Chaves estáveis de cache da home — pareadas com TTLs internos das edge functions.
const HOME_CATEGORIES_KEY = "home:categories";
const HOME_FEATURED_KEY = "home:featured:6";

let _isHydrated = false;

function LandingPage() {
  const navigate = useNavigate();
  // Lê cache de forma síncrona → render instantâneo em revisitas.
  const initialCats = fetchSWR<{ rows: Category[] }>(
    HOME_CATEGORIES_KEY,
    "categories-list",
    undefined,
    { ttlMs: 5 * 60_000 },
  );
  const initialFeat = fetchSWR<{ rows: Professional[] }>(
    HOME_FEATURED_KEY,
    "professionals-list",
    { featured: true, pageSize: 6 },
    { ttlMs: 60_000 },
  );

  const [categories, setCategories] = useState<Category[]>(
    () => initialCats.cached?.rows.slice(0, 12) ?? [],
  );
  const [featured, setFeatured] = useState<Professional[]>(() => initialFeat.cached?.rows ?? []);
  const [catsLoading, setCatsLoading] = useState(!initialCats.cached);
  const [featLoading, setFeatLoading] = useState(!initialFeat.cached);
  const [isHydrated, setIsHydrated] = useState(_isHydrated);
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");

  useEffect(() => {
    _isHydrated = true;
    setIsHydrated(true);

    let alive = true;
    initialCats.fresh.then((r) => {
      if (!alive) return;
      if (r?.rows) setCategories(r.rows.slice(0, 12));
      setCatsLoading(false);
    });
    initialFeat.fresh.then((r) => {
      if (!alive) return;
      if (r?.rows) setFeatured(r.rows);
      setFeatLoading(false);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goSearch = () => {
    navigate({
      to: "/buscar",
      search: {
        q: search.trim() || undefined,
        city: city.trim() || undefined,
      },
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />

      <section className="relative overflow-hidden bg-hero-gradient text-foreground">
        <div className="absolute inset-0 bg-dot-pattern opacity-10" />
        <div className="relative mx-auto w-full max-w-6xl px-4 py-24 text-center sm:py-32">
          <Badge className="mb-6 border-primary/20 bg-primary/10 text-primary hover:bg-primary/20">
            Profissionais confiáveis · Perto de você
          </Badge>
          <h1 className="text-5xl font-extrabold tracking-tight sm:text-7xl">
            Encontre o <span className="text-primary">profissional ideal</span>
            <br className="hidden sm:block" /> para sua casa
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-xl text-muted-foreground">
            Pedreiros, eletricistas, encanadores, pintores e serviços no RCS Prime Service — fale
            direto pelo WhatsApp, sem taxas escondidas.
          </p>

          <div className="mx-auto mt-12 flex max-w-3xl flex-col gap-3 rounded-2xl bg-card p-3 shadow-[var(--shadow-lg)] border border-border/50 sm:flex-row">
            <div className="flex flex-1 items-center gap-2 px-4">
              <Search className="h-5 w-5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="O que você precisa? (ex: encanador)"
                className="h-12 border-0 bg-transparent text-foreground shadow-none focus-visible:ring-0 text-base"
                onKeyDown={(e) => e.key === "Enter" && goSearch()}
              />
            </div>
            <div className="flex flex-1 items-center gap-2 border-t border-border/50 px-4 sm:border-l sm:border-t-0">
              <MapPin className="h-5 w-5 text-muted-foreground" />
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Sua cidade"
                className="h-12 border-0 bg-transparent text-foreground shadow-none focus-visible:ring-0 text-base"
                onKeyDown={(e) => e.key === "Enter" && goSearch()}
              />
            </div>
            <Button size="lg" onClick={goSearch} className="h-12 px-8 text-base shadow-sm">
              Buscar
            </Button>
          </div>

          <div className="mx-auto mt-16 grid max-w-3xl grid-cols-3 gap-6 text-sm text-foreground/80 sm:gap-12">
            <div>
              <div className="text-3xl font-bold text-foreground">5.000+</div>
              <div className="mt-1 text-muted-foreground">Profissionais</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-foreground">200+</div>
              <div className="mt-1 text-muted-foreground">Cidades</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-foreground">100%</div>
              <div className="mt-1 text-muted-foreground">Direto via WhatsApp</div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-24">
        <div className="mb-12 text-center">
          <Badge variant="outline" className="mb-4 border-primary/20 bg-primary/5 text-primary">
            Categorias
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Encontre profissionais por categoria
          </h2>
          <p className="mt-3 text-lg text-muted-foreground">
            Escolha a categoria e encontre quem está perto de você.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {!isHydrated || (catsLoading && categories.length === 0)
            ? Array.from({ length: 12 }).map((_, i) => (
                <Card
                  key={`cat-skel-${i}`}
                  className="flex h-full flex-col items-center justify-center gap-3 p-6 border-border/40 shadow-none"
                >
                  <Skeleton className="h-12 w-12 rounded-xl" />
                  <Skeleton className="h-4 w-20" />
                </Card>
              ))
            : categories.map((c) => {
                const Icon = getCategoryIcon(c.icon);
                return (
                  <Link
                    key={c.id}
                    to="/buscar"
                    search={{ category: c.slug } as never}
                    className="h-full"
                  >
                    <Card className="group flex h-full flex-col items-center justify-center gap-3 p-6 text-center transition-all duration-300 border-border/40 shadow-sm hover:border-primary/30 hover:shadow-[var(--shadow-md)] hover:-translate-y-1">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/5 text-primary transition-transform duration-300 group-hover:scale-110">
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="text-sm font-medium">{c.name}</span>
                    </Card>
                  </Link>
                );
              })}
        </div>
      </section>

      {(featLoading || featured.length > 0) && (
        <section className="bg-muted/20 py-24 border-y border-border/30">
          <div className="mx-auto w-full max-w-6xl px-4">
            <div className="mb-10 flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <Badge
                  variant="outline"
                  className="mb-4 border-primary/20 bg-primary/5 text-primary"
                >
                  Destaque
                </Badge>
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  Profissionais em destaque
                </h2>
              </div>
              <Link to="/buscar" className="text-sm font-medium text-primary hover:underline">
                Ver todos →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {!isHydrated || (featLoading && featured.length === 0)
                ? Array.from({ length: 6 }).map((_, i) => (
                    <Card key={`feat-skel-${i}`} className="p-6 border-border/40 shadow-sm">
                      <div className="flex items-start gap-4">
                        <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
                        <div className="flex-1 space-y-3">
                          <Skeleton className="h-5 w-3/4" />
                          <Skeleton className="h-3 w-1/2" />
                          <Skeleton className="h-3 w-2/3" />
                        </div>
                      </div>
                      <Skeleton className="mt-6 h-10 w-full" />
                    </Card>
                  ))
                : featured.map((p) => <ProfessionalCard key={p.id} pro={p} />)}
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto w-full max-w-6xl px-4 py-24">
        <div className="mb-16 text-center">
          <Badge variant="outline" className="mb-4 border-primary/20 bg-primary/5 text-primary">
            Como funciona
          </Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Simples, rápido e seguro
          </h2>
        </div>
        <div className="grid gap-8 md:grid-cols-3">
          {[
            {
              icon: Search,
              title: "Busque o serviço",
              desc: "Encontre o profissional ideal por categoria e cidade.",
            },
            {
              icon: Star,
              title: "Compare profissionais",
              desc: "Veja avaliações, experiência e portfólio.",
            },
            {
              icon: MessageCircle,
              title: "Fale pelo WhatsApp",
              desc: "Negocie direto com o profissional, sem taxas.",
            },
          ].map((step) => (
            <Card
              key={step.title}
              className="p-8 text-center border-border/30 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/5 text-primary">
                <step.icon className="h-8 w-8" />
              </div>
              <h3 className="mb-3 text-xl font-semibold">{step.title}</h3>
              <p className="text-base text-muted-foreground leading-relaxed">{step.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-12 pb-24">
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="overflow-hidden border-primary/10 bg-primary/5 p-10 text-center sm:text-left transition-colors hover:bg-primary/10">
            <Briefcase className="mb-6 h-12 w-12 text-primary mx-auto sm:mx-0" />
            <h3 className="mb-3 text-2xl font-bold tracking-tight">É profissional?</h3>
            <p className="mb-8 text-lg text-muted-foreground">
              Cadastre-se gratuitamente e receba pedidos de orçamento direto no seu WhatsApp.
            </p>
            <Link to="/signup">
              <Button size="lg" className="w-full sm:w-auto">
                Cadastrar como profissional
              </Button>
            </Link>
          </Card>
          <Card className="overflow-hidden border-border/50 bg-card p-10 text-center sm:text-left shadow-sm">
            <ShieldCheck className="mb-6 h-12 w-12 text-primary mx-auto sm:mx-0" />
            <h3 className="mb-3 text-2xl font-bold tracking-tight">Precisa de um serviço?</h3>
            <p className="mb-8 text-lg text-muted-foreground">
              Encontre profissionais verificados perto de você em segundos.
            </p>
            <Link to="/buscar">
              <Button variant="outline" size="lg" className="w-full sm:w-auto">
                Buscar profissional
              </Button>
            </Link>
          </Card>
        </div>
      </section>

      <PublicFooter />
      <ScrollToTopButton />
    </div>
  );
}

export function PublicHeader() {
  const { session } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl text-primary-foreground"
            style={{ background: "var(--gradient-brand)" }}
          >
            <Wrench className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold">RCS Prime Service</span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
          <Link to="/" className="hover:text-primary">
            Início
          </Link>
          <Link to="/buscar" className="hover:text-primary">
            Profissionais
          </Link>
          <Link to="/pedidos" className="hover:text-primary">
            Pedidos abertos
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {session ? (
            <Link to="/dashboard">
              <Button variant="premium" size="sm" className="gap-2 shadow-sm">
                <LayoutDashboard className="h-4 w-4" />
                <span>Meu Painel</span>
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Entrar
                </Button>
              </Link>
              <Link to="/signup">
                <Button size="sm">Cadastrar</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-sidebar text-sidebar-foreground">
      <div className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ background: "var(--gradient-brand)" }}
              >
                <Wrench className="h-4 w-4 text-white" />
              </div>
              <span className="font-bold">RCS Prime Service</span>
            </div>
            <p className="text-sm opacity-80">Profissionais confiáveis perto de você.</p>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase opacity-60">Navegue</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/buscar" className="hover:text-primary">
                  Buscar profissional
                </Link>
              </li>
              <li>
                <Link to="/pedidos" className="hover:text-primary">
                  Pedidos em aberto
                </Link>
              </li>
              <li>
                <Link to="/signup" className="hover:text-primary">
                  Sou profissional
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-primary">
                  Entrar
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase opacity-60">Legal</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/terms" className="hover:text-primary">
                  Termos de uso
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-primary">
                  Política de privacidade
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-sidebar-border pt-6 text-center text-xs opacity-70">
          © {new Date().getFullYear()} RCS Prime Service. Todos os direitos reservados.
        </div>
      </div>
    </footer>
  );
}

function ProfessionalCard({ pro }: { pro: Professional }) {
  const wppLink = pro.whatsapp
    ? `https://wa.me/${pro.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Olá ${pro.display_name}, vi seu perfil no RCS Prime Service.`)}`
    : null;
  return (
    <Card className="flex flex-col h-full overflow-hidden p-6 border-border/40 shadow-sm transition-all duration-300 hover:border-primary/30 hover:shadow-md hover:-translate-y-1">
      <div className="flex items-start gap-4">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-lg font-semibold text-primary border border-primary/20">
          {pro.avatar_url ? (
            <img src={pro.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            pro.display_name.charAt(0)
          )}
          {pro.is_online && (
            <span
              title="Disponível agora"
              className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-card bg-success"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-lg font-bold text-foreground">{pro.display_name}</h3>
            {pro.is_featured && (
              <Badge
                variant="secondary"
                className="bg-primary/10 text-primary hover:bg-primary/20 text-[10px] uppercase px-1.5 py-0"
              >
                Destaque
              </Badge>
            )}
            {pro.accepting_clients === false && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground">
                Agenda cheia
              </Badge>
            )}
          </div>
          {pro.categories?.name && (
            <p className="text-sm font-medium text-primary mt-0.5">{pro.categories.name}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {(pro.city || pro.state) && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />{" "}
                {[pro.city, pro.state].filter(Boolean).join(" - ")}
              </span>
            )}
            {pro.rating_count > 0 && (
              <span className="flex items-center gap-1 font-medium text-foreground">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {pro.rating_avg.toFixed(1)}
                <span className="font-normal text-muted-foreground">({pro.rating_count})</span>
              </span>
            )}
          </div>
        </div>
      </div>
      {pro.headline && (
        <p className="mt-4 flex-1 line-clamp-2 text-sm text-muted-foreground leading-relaxed">
          {pro.headline}
        </p>
      )}
      {!pro.headline && <div className="flex-1" />}
      <div className="mt-6 flex gap-3 pt-4 border-t border-border/40">
        {wppLink && (
          <a href={wppLink} target="_blank" rel="noopener noreferrer" className="flex-1">
            <Button className="w-full bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90 shadow-none">
              <MessageCircle className="mr-2 h-4 w-4" /> WhatsApp
            </Button>
          </a>
        )}
        <Link to="/profissional/$id" params={{ id: pro.id }} className="flex-1">
          <Button
            variant="outline"
            className="w-full border-border/60 hover:bg-primary/5 hover:text-primary"
          >
            Ver perfil
          </Button>
        </Link>
      </div>
    </Card>
  );
}

function ScrollToTopButton() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const toggleVisibility = () => {
      if (window.scrollY > 300) setIsVisible(true);
      else setIsVisible(false);
    };
    window.addEventListener("scroll", toggleVisibility);
    return () => window.removeEventListener("scroll", toggleVisibility);
  }, []);

  if (!isVisible) return null;

  return (
    <Button
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      size="icon"
      className="fixed bottom-6 right-6 z-50 h-12 w-12 rounded-full shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-xl bg-primary text-primary-foreground"
      aria-label="Voltar ao topo"
    >
      <ArrowUp className="h-6 w-6" />
    </Button>
  );
}

export { ProfessionalCard };
