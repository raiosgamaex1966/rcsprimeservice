import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Loader2,
  Plus,
  Pencil,
  Trash2,
  Star,
  MessageSquare,
  Tag,
  MapPin,
  Download,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/auth/AuthProvider";
import { callFn } from "@/lib/api";
import type { Category } from "@/lib/types";
import { getCategoryIcon, getCategoryIconLabel, CATEGORY_ICON_KEYS } from "@/lib/category-icons";

export const Route = createFileRoute("/_authenticated/admin/marketplace")({
  component: AdminMarketplacePage,
});

type AdminPro = {
  id: string;
  display_name: string;
  headline: string | null;
  city: string | null;
  state: string | null;
  whatsapp: string | null;
  avatar_url: string | null;
  is_featured: boolean;
  is_online: boolean;
  accepting_clients: boolean;
  rating_avg: number;
  rating_count: number;
  categories?: { name: string; slug: string; icon?: string | null } | null;
};

type AdminQuote = {
  id: string;
  professional_id: string;
  client_name: string;
  client_email: string | null;
  client_phone: string | null;
  message: string;
  status: string;
  created_at: string;
  professionals?: { display_name: string; city: string | null; state: string | null } | null;
};

function AdminMarketplacePage() {
  const { isGlobalAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && !isGlobalAdmin) {
      toast.error("Acesso restrito a administradores");
      navigate({ to: "/dashboard" });
    }
  }, [authLoading, isGlobalAdmin, navigate]);

  if (authLoading || !isGlobalAdmin) {
    return (
      <div className="flex h-full items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Painel do Marketplace</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie categorias, destaque profissionais e acompanhe pedidos por cidade.
        </p>
      </div>
      <Tabs defaultValue="categories">
        <TabsList>
          <TabsTrigger value="categories">
            <Tag className="mr-2 h-4 w-4" /> Categorias
          </TabsTrigger>
          <TabsTrigger value="professionals">
            <Star className="mr-2 h-4 w-4" /> Profissionais
          </TabsTrigger>
          <TabsTrigger value="quotes">
            <MessageSquare className="mr-2 h-4 w-4" /> Orçamentos
          </TabsTrigger>
        </TabsList>
        <TabsContent value="categories" className="mt-4">
          <CategoriesTab />
        </TabsContent>
        <TabsContent value="professionals" className="mt-4">
          <ProfessionalsTab />
        </TabsContent>
        <TabsContent value="quotes" className="mt-4">
          <QuotesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function CategoriesTab() {
  const [rows, setRows] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Category | null>(null);
  const [open, setOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    const r = await callFn<{ rows: Category[] }>("categories-list");
    setRows(r.data?.rows ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (id: string) => {
    if (!confirm("Desativar esta categoria?")) return;
    const r = await callFn("admin-categories-delete", { id });
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success("Categoria desativada");
    load();
  };

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {loading ? "Carregando…" : `${rows.length} categoria(s) ativa(s)`}
        </p>
        <Button
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" /> Nova categoria
        </Button>
      </div>
      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">Ícone</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Ordem</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => {
                const Icon = getCategoryIcon(c.icon);
                return (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-soft text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-muted-foreground">{c.slug}</TableCell>
                    <TableCell>{c.sort_order}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="border-success/40 text-success">
                        Ativa
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditing(c);
                          setOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(c.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <CategoryDialog
        open={open}
        setOpen={setOpen}
        category={editing}
        onSaved={() => {
          setOpen(false);
          load();
        }}
      />
    </Card>
  );
}

function CategoryDialog({
  open,
  setOpen,
  category,
  onSaved,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  category: Category | null;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({ name: "", slug: "", icon: "", sort_order: 0 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        name: category?.name ?? "",
        slug: category?.slug ?? "",
        icon: category?.icon ?? "",
        sort_order: category?.sort_order ?? 0,
      });
    }
  }, [open, category]);

  const submit = async () => {
    if (form.name.trim().length < 2) {
      toast.error("Nome muito curto");
      return;
    }
    setSaving(true);
    const r = await callFn("admin-categories-upsert", {
      id: category?.id,
      name: form.name.trim(),
      slug: form.slug.trim() || form.name.trim().toLowerCase().replace(/\s+/g, "-"),
      icon: form.icon.trim() || null,
      sort_order: Number(form.sort_order) || 0,
      active: true,
    });
    setSaving(false);
    if (r.error) {
      toast.error(r.error);
      return;
    }
    toast.success(category ? "Categoria atualizada" : "Categoria criada");
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? "Editar categoria" : "Nova categoria"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Nome *</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>Slug (URL)</Label>
            <Input
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="ex: pedreiro"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Ícone</Label>
              <div className="flex items-center gap-2">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-primary-soft text-primary">
                  {(() => {
                    const Icon = getCategoryIcon(form.icon);
                    return <Icon className="h-5 w-5" />;
                  })()}
                </div>
                <Select
                  value={form.icon || "none"}
                  onValueChange={(v) => setForm({ ...form, icon: v === "none" ? "" : v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecionar ícone" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectItem value="none">Sem ícone (padrão)</SelectItem>
                    {CATEGORY_ICON_KEYS.map((key) => {
                      const Icon = getCategoryIcon(key);
                      return (
                        <SelectItem key={key} value={key}>
                          <span className="flex items-center gap-2">
                            <Icon className="h-4 w-4 text-primary" />
                            {getCategoryIconLabel(key)}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Ordem</Label>
              <Input
                type="number"
                value={form.sort_order}
                onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? "Salvando…" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProfessionalsTab() {
  const [rows, setRows] = useState<AdminPro[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const r = await callFn<{ rows: AdminPro[]; total: number }>("admin-professionals-list", {
      search: search.trim() || undefined,
      pageSize: 60,
    });
    setRows(r.data?.rows ?? []);
    setLoading(false);
  };

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const toggleFeatured = async (id: string, value: boolean) => {
    setBusyId(id);
    const r = await callFn("admin-professionals-feature", { id, featured: value });
    setBusyId(null);
    if (r.error) {
      toast.error(r.error);
      return;
    }
    setRows((prev) => prev.map((p) => (p.id === id ? { ...p, is_featured: value } : p)));
    toast.success(value ? "Profissional em destaque" : "Destaque removido");
  };

  return (
    <Card className="p-4 sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {loading ? "Carregando…" : `${rows.length} profissional(is)`}
        </p>
        <Input
          className="sm:max-w-xs"
          placeholder="Buscar por nome / cidade…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
          Nenhum profissional encontrado.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Profissional</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Cidade</TableHead>
                <TableHead>Avaliação</TableHead>
                <TableHead className="text-right">Destaque</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary-soft text-sm font-semibold text-primary">
                        {p.avatar_url ? (
                          <img src={p.avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          p.display_name.charAt(0)
                        )}
                      </div>
                      <div>
                        <p className="font-medium">{p.display_name}</p>
                        {p.headline && (
                          <p className="text-xs text-muted-foreground line-clamp-1">{p.headline}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {p.categories?.name
                      ? (() => {
                          const Icon = getCategoryIcon(p.categories.icon);
                          return (
                            <span className="inline-flex items-center gap-1.5">
                              <Icon className="h-4 w-4 text-primary" />
                              {p.categories.name}
                            </span>
                          );
                        })()
                      : "—"}
                  </TableCell>
                  <TableCell className="text-sm">
                    {[p.city, p.state].filter(Boolean).join(" - ") || "—"}
                  </TableCell>
                  <TableCell className="text-sm">
                    {p.rating_avg.toFixed(1)}{" "}
                    <span className="text-muted-foreground">({p.rating_count})</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Switch
                      checked={p.is_featured}
                      disabled={busyId === p.id}
                      onCheckedChange={(v) => toggleFeatured(p.id, v)}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

function QuotesTab() {
  const [rows, setRows] = useState<AdminQuote[]>([]);
  const [cities, setCities] = useState<{ city: string; count: number }[]>([]);
  const [city, setCity] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    setLoading(true);
    const r = await callFn<{ rows: AdminQuote[]; cities: { city: string; count: number }[] }>(
      "admin-quotes-list",
      {
        city: city.trim() || undefined,
        status,
        pageSize: 60,
      },
    );
    setRows(r.data?.rows ?? []);
    setCities(r.data?.cities ?? []);
    setLoading(false);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-quotes-export`;
      // Mirror the EXACT same filters as the list call.
      const payload = { city: city.trim() || undefined, status };
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token ?? ""}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const exported = Number(res.headers.get("X-Export-Count") ?? "0");
      const total = Number(res.headers.get("X-Export-Total") ?? exported);
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `pedidos-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
      const filterDesc =
        [city.trim() && `cidade: ${city.trim()}`, status !== "all" && `status: ${status}`]
          .filter(Boolean)
          .join(" · ") || "todos os filtros";
      toast.success(`CSV exportado: ${exported} de ${total} pedido(s)`, {
        description: filterDesc,
      });
    } catch (e) {
      toast.error("Falha ao exportar CSV", { description: (e as Error).message });
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, status]);

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-6">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <MapPin className="h-4 w-4 text-primary" /> Pedidos por cidade
        </h3>
        {cities.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum dado ainda.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {cities.map((c) => (
              <button
                key={c.city}
                onClick={() => setCity(c.city === "—" ? "" : c.city)}
                className="rounded-full border border-border bg-card px-3 py-1 text-xs transition-colors hover:bg-primary-soft hover:text-primary"
              >
                {c.city} <span className="ml-1 font-semibold text-primary">{c.count}</span>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-4 sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {loading ? "Carregando…" : `${rows.length} pedido(s)`}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              className="sm:w-56"
              placeholder="Filtrar por cidade…"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos status</SelectItem>
                <SelectItem value="new">Novos</SelectItem>
                <SelectItem value="contacted">Contatados</SelectItem>
                <SelectItem value="closed">Fechados</SelectItem>
              </SelectContent>
            </Select>
            {(city || status !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCity("");
                  setStatus("all");
                }}
              >
                Limpar filtros
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={exporting || loading}>
              {exporting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Exportar CSV
            </Button>
          </div>
        </div>
        {loading ? (
          <Skeleton className="h-40 w-full" />
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-12 text-center">
            <MessageSquare className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
            <p className="text-sm font-medium">Nenhum pedido encontrado</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {city || status !== "all"
                ? "Ajuste ou limpe os filtros para ver mais resultados."
                : "Quando clientes solicitarem orçamentos, eles aparecerão aqui."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((q) => (
              <div key={q.id} className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">
                      {q.client_name}{" "}
                      <span className="text-xs text-muted-foreground">
                        → {q.professionals?.display_name}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {q.professionals?.city
                        ? `${q.professionals.city}${q.professionals.state ? ` - ${q.professionals.state}` : ""}`
                        : "Sem cidade"}{" "}
                      · {new Date(q.created_at).toLocaleString("pt-BR")}
                    </p>
                  </div>
                  <Badge variant="outline">{q.status}</Badge>
                </div>
                <p className="mt-2 text-sm">{q.message}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {q.client_email ?? "—"} · {q.client_phone ?? "—"}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
