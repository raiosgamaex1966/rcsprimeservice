import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Search, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { DataPagination } from "@/components/DataPagination";
import { callFn } from "@/lib/api";
import type { Category, Professional } from "@/lib/types";
import { ProfessionalCard, PublicHeader, PublicFooter } from "@/routes/index";
import { breadcrumbJsonLd, buildSeo } from "@/lib/seo";
import { getCategoryIcon } from "@/lib/category-icons";

const seo = buildSeo({
  title: "Buscar profissionais — RCS Prime ProService",
  description:
    "Encontre profissionais por categoria, cidade e estado. Pedreiros, eletricistas, encanadores, pintores e serviços verificados no RCS Prime ProService.",
  path: "/buscar",
});

const breadcrumb = breadcrumbJsonLd([
  { name: "Início", path: "/" },
  { name: "Buscar profissionais", path: "/buscar" },
]);

type SearchParams = { q?: string; city?: string; state?: string; category?: string; page?: number };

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

export const Route = createFileRoute("/buscar")({
  head: () => ({
    meta: seo.meta,
    links: seo.links,
    scripts: [{ type: "application/ld+json", children: JSON.stringify(breadcrumb) }],
  }),
  validateSearch: (s: Record<string, unknown>): SearchParams => {
    const rawPage = Number(s.page);
    return {
      q: typeof s.q === "string" ? s.q : undefined,
      city: typeof s.city === "string" ? s.city : undefined,
      state: typeof s.state === "string" ? s.state : undefined,
      category: typeof s.category === "string" ? s.category : undefined,
      page: Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : undefined,
    };
  },
  component: SearchPage,
});

function SearchPage() {
  const initial = Route.useSearch();
  const navigate = useNavigate({ from: "/buscar" });
  const [search, setSearch] = useState(initial.q ?? "");
  const [city, setCity] = useState(initial.city ?? "");
  const [stateUf, setStateUf] = useState(initial.state ?? "");
  const [category, setCategory] = useState(initial.category ?? "");
  const [page, setPage] = useState(initial.page ?? 1);
  const [pageSize, setPageSize] = useState(12);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rows, setRows] = useState<Professional[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    callFn<{ rows: Category[] }>("categories-list").then((r) => setCategories(r.data?.rows ?? []));
  }, []);

  // Sync state -> URL params (debounced)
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

  const load = async () => {
    setLoading(true);
    const r = await callFn<{ rows: Professional[]; total: number }>("professionals-list", {
      search: search || undefined,
      city: city || undefined,
      state: stateUf || undefined,
      categorySlug: category || undefined,
      page,
      pageSize,
    });
    setRows(r.data?.rows ?? []);
    setTotal(r.data?.total ?? 0);
    setLoading(false);
  };

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, city, stateUf, category, page, pageSize]);

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <div className="border-b border-border bg-muted/30">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-card px-3">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar profissional…"
              className="border-0 shadow-none focus-visible:ring-0"
            />
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 sm:w-56">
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

      <div className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Buscar Profissionais</h1>
          <p className="text-sm text-muted-foreground">
            {loading
              ? "Buscando…"
              : total === 0
                ? "Nenhum profissional encontrado"
                : total === 1
                  ? "1 encontrado"
                  : `${total.toLocaleString("pt-BR")} encontrados`}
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
            <Search className="mx-auto mb-4 h-12 w-12 text-muted-foreground/40" />
            <h3 className="text-xl font-bold">Nenhum profissional encontrado</h3>
            <p className="mt-2 text-base text-muted-foreground">
              Tente ampliar a busca removendo filtros ou usar palavras diferentes.
            </p>
            <Button
              variant="outline"
              className="mt-6 border-border/60 hover:bg-muted"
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
          </div>
        ) : (
          <>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {rows.map((p) => (
                <ProfessionalCard key={p.id} pro={p} />
              ))}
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
              itemLabel={{ singular: "profissional", plural: "profissionais" }}
            />
          </>
        )}
      </div>
      <PublicFooter />
    </div>
  );
}
