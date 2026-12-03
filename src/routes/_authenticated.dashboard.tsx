import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Search,
  Wrench,
  Mail,
  MessageCircle,
  Briefcase,
  Users,
  Loader2,
  Star,
  ClipboardList,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DataPagination } from "@/components/DataPagination";
import { ReviewDialog } from "@/components/ReviewDialog";
import { callFn } from "@/lib/api";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import type { Professional, ServiceQuote } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
});

function DashboardPage() {
  const { user, profile, kind, isGlobalAdmin } = useAuth();
  const displayName = profile?.fullName || user?.email || "";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Olá, {displayName} 👋</h1>
        <div className="mt-1 flex items-center text-sm text-muted-foreground">
          {kind === "professional"
            ? "Sua conta de profissional"
            : kind === "admin"
              ? "Painel administrativo"
              : "Sua conta de cliente"}
          {isGlobalAdmin && <Badge className="ml-2">Admin global</Badge>}
        </div>
      </div>

      {!isGlobalAdmin && kind === "client" && <ClientDashboard />}
      {!isGlobalAdmin && kind === "professional" && <ProfessionalDashboard />}
      {(kind === "admin" || isGlobalAdmin) && <AdminDashboard />}
    </div>
  );
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  new: { label: "Novo", className: "border-primary/40 text-primary bg-primary-soft" },
  contacted: {
    label: "Em contato",
    className: "border-blue-500/40 text-blue-600 bg-blue-50 dark:bg-blue-950/30",
  },
  closed: { label: "Concluído", className: "border-success/40 text-success bg-success/10" },
};

function QuoteStatusBadge({ status }: { status: string }) {
  const s = STATUS_LABELS[status] ?? { label: status, className: "" };
  return (
    <Badge variant="outline" className={s.className}>
      {s.label}
    </Badge>
  );
}

function statusLabel(s: string) {
  return STATUS_LABELS[s]?.label ?? s;
}

function ClientDashboard() {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link to="/buscar">
          <Card className="group flex h-full items-start gap-4 p-6 transition-all hover:border-primary/40 hover:shadow-[var(--shadow-md)]">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Search className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-semibold">Buscar profissionais</h3>
              <p className="text-sm text-muted-foreground">
                Encontre o profissional ideal na sua cidade
              </p>
            </div>
          </Card>
        </Link>
        <Link to="/pedidos">
          <Card className="group flex h-full items-start gap-4 p-6 transition-all hover:border-primary/40 hover:shadow-[var(--shadow-md)]">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <ClipboardList className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-semibold">Publicar pedido em aberto</h3>
              <p className="text-sm text-muted-foreground">
                Descreva o serviço e receba contato de profissionais
              </p>
            </div>
          </Card>
        </Link>
        <Card className="flex items-start gap-4 bg-primary-soft p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Wrench className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold">Quer oferecer serviços?</h3>
            <p className="mb-3 text-sm text-muted-foreground">
              Cadastre-se como profissional e receba orçamentos.
            </p>
            <Link to="/meu-perfil-profissional">
              <Button size="sm">Virar profissional</Button>
            </Link>
          </div>
        </Card>
      </div>

      <ClientQuotesSection />
    </>
  );
}

/** Generic paginated quotes list section, shared by client & professional. */
function QuotesListSection({
  title,
  mode,
  emptyText,
  refreshTick = 0,
  renderItem,
}: {
  title: string;
  mode: "client" | "professional";
  emptyText: string;
  refreshTick?: number;
  renderItem: (q: ServiceQuote, replace: (next: ServiceQuote) => void) => React.ReactNode;
}) {
  const [quotes, setQuotes] = useState<ServiceQuote[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    callFn<{ rows: ServiceQuote[]; total: number }>("quotes-list-mine", {
      as: mode,
      page,
      pageSize,
      sort,
    }).then((r) => {
      setQuotes(r.data?.rows ?? []);
      setTotal(r.data?.total ?? 0);
      setLoading(false);
    });
  }, [mode, page, pageSize, sort, refreshTick]);

  const replaceOne = (next: ServiceQuote) =>
    setQuotes((prev) => prev.map((x) => (x.id === next.id ? next : x)));

  return (
    <Card className="mt-6 p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Ordenar por</span>
          <Select
            value={sort}
            onValueChange={(v) => {
              setSort(v as "newest" | "oldest");
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Mais recentes</SelectItem>
              <SelectItem value="oldest">Mais antigos</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {loading ? (
        <Skeleton className="h-32 w-full" />
      ) : quotes.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center">
          <Mail className="mx-auto mb-2 h-8 w-8 text-muted-foreground/60" />
          <p className="text-sm text-muted-foreground">{emptyText}</p>
        </div>
      ) : (
        <>
          <div className="space-y-3">{quotes.map((q) => renderItem(q, replaceOne))}</div>
          <DataPagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={(s) => {
              setPageSize(s);
              setPage(1);
            }}
            itemLabel={{ singular: "pedido", plural: "pedidos" }}
          />
        </>
      )}
    </Card>
  );
}

function ClientQuotesSection() {
  return (
    <QuotesListSection
      title="Meus pedidos"
      mode="client"
      emptyText="Você ainda não enviou nenhum pedido."
      renderItem={(q, replace) => <ClientQuoteRow key={q.id} quote={q} onReplace={replace} />}
    />
  );
}

function ClientQuoteRow({
  quote,
  onReplace,
}: {
  quote: ServiceQuote;
  onReplace: (next: ServiceQuote) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [pendingClose, setPendingClose] = useState(false);
  const [optimistic, setOptimistic] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [hasReview, setHasReview] = useState<boolean | null>(null);
  const displayStatus = optimistic ?? quote.status;

  useEffect(() => {
    if (displayStatus !== "closed") {
      setHasReview(null);
      return;
    }
    let cancelled = false;
    callFn<{ id: string } | null>("reviews-mine", { quote_id: quote.id }).then((r) => {
      if (!cancelled) setHasReview(!!r.data);
    });
    return () => {
      cancelled = true;
    };
  }, [displayStatus, quote.id]);

  const confirmClose = async () => {
    const previous = quote.status;
    setPendingClose(false);
    setOptimistic("closed");
    setBusy(true);
    const r = await callFn<{ id: string; status: string }>("quotes-update-status", {
      id: quote.id,
      status: "closed",
    });
    if (r.error) {
      const fresh = await callFn<{ id: string; status: string }>("quote-get", { id: quote.id });
      const truth = fresh.data?.status ?? previous;
      setOptimistic(null);
      onReplace({ ...quote, status: truth });
      setBusy(false);
      toast.error(r.error);
      return;
    }
    const fresh = await callFn<{ id: string; status: string }>("quote-get", { id: quote.id });
    const finalStatus = fresh.data?.status ?? r.data?.status ?? "closed";
    setOptimistic(null);
    onReplace({ ...quote, status: finalStatus });
    setBusy(false);
    if (finalStatus !== "closed") {
      toast.message("Status alterado por outra pessoa", {
        description: `Estado atual: ${statusLabel(finalStatus)}`,
      });
    } else {
      toast.success("Pedido encerrado");
      setReviewOpen(true);
    }
  };

  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{quote.professionals?.display_name}</p>
          <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{quote.message}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {new Date(quote.created_at).toLocaleString("pt-BR")}
          </p>
        </div>
        <QuoteStatusBadge status={displayStatus} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {displayStatus !== "closed" && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setPendingClose(true)}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Encerrar pedido
          </Button>
        )}
        {displayStatus === "closed" && hasReview === false && (
          <Button size="sm" onClick={() => setReviewOpen(true)}>
            <Star className="mr-2 h-4 w-4" /> Avaliar profissional
          </Button>
        )}
        {displayStatus === "closed" && hasReview === true && (
          <Button size="sm" variant="outline" onClick={() => setReviewOpen(true)}>
            <Star className="mr-2 h-4 w-4" /> Ver minha avaliação
          </Button>
        )}
      </div>

      <AlertDialog
        open={pendingClose}
        onOpenChange={(o) => {
          if (!o) setPendingClose(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Encerrar este pedido?</AlertDialogTitle>
            <AlertDialogDescription>
              O pedido passará para <strong>Concluído</strong> e não poderá voltar para outros
              estados. Use isso quando o serviço já foi resolvido ou se você não tem mais interesse.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmClose}>Encerrar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ReviewDialog
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        quoteId={quote.id}
        professionalId={quote.professional_id}
        professionalName={quote.professionals?.display_name ?? "profissional"}
        onSubmitted={() => setHasReview(true)}
      />
    </div>
  );
}

function ProfessionalDashboard() {
  const [pro, setPro] = useState<Professional | null>(null);
  const [loadingPro, setLoadingPro] = useState(true);
  const [quotesRefreshTick, setQuotesRefreshTick] = useState(0);

  useEffect(() => {
    callFn<Professional>("professionals-me").then((p) => {
      setPro(p.data);
      setLoadingPro(false);
    });
  }, []);

  // Notificação em tempo real quando um cliente envia um novo orçamento
  useEffect(() => {
    if (!pro?.id) return;
    const channel = supabase
      .channel(`pro-quotes-${pro.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "service_quotes",
          filter: `professional_id=eq.${pro.id}`,
        },
        (payload) => {
          const clientName =
            typeof (payload.new as { client_name?: unknown })?.client_name === "string"
              ? (payload.new as { client_name: string }).client_name
              : "Um cliente";
          toast.success("Novo pedido de orçamento recebido!", {
            description: `${clientName} acabou de solicitar um orçamento.`,
          });
          setQuotesRefreshTick((t) => t + 1);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [pro?.id]);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <Mail className="h-5 w-5 text-primary" />
            <div>
              <p className="text-2xl font-bold">{pro ? "✓" : "—"}</p>
              <p className="text-xs text-muted-foreground">Perfil ativo</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <Briefcase className="h-5 w-5 text-primary" />
            <div>
              <p className="text-2xl font-bold">{pro?.is_featured ? "Sim" : "Não"}</p>
              <p className="text-xs text-muted-foreground">Em destaque</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-primary" />
            <div>
              <p className="text-2xl font-bold">{pro?.rating_avg?.toFixed(1) ?? "—"}</p>
              <p className="text-xs text-muted-foreground">Avaliação média</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Meu perfil profissional</h2>
          <Link to="/meu-perfil-profissional">
            <Button size="sm" variant="outline">
              Editar perfil
            </Button>
          </Link>
        </div>
        {loadingPro ? (
          <Skeleton className="h-20 w-full" />
        ) : !pro ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-center">
            <p className="mb-3 text-sm text-muted-foreground">
              Você ainda não tem um perfil profissional público.
            </p>
            <Link to="/meu-perfil-profissional">
              <Button>Criar perfil profissional</Button>
            </Link>
          </div>
        ) : (
          <div>
            <p className="font-medium">{pro.display_name}</p>
            <p className="text-sm text-muted-foreground">{pro.headline ?? "Sem título curto"}</p>
            <Link
              to="/profissional/$id"
              params={{ id: pro.id }}
              className="mt-2 inline-block text-sm text-primary hover:underline"
            >
              Ver perfil público →
            </Link>
          </div>
        )}
      </Card>

      <QuotesListSection
        title="Pedidos de orçamento recebidos"
        mode="professional"
        refreshTick={quotesRefreshTick}
        emptyText="Nenhum pedido recebido ainda. Quando alguém solicitar orçamento, aparece aqui."
        renderItem={(q, replace) => <ProQuoteRow key={q.id} quote={q} onReplace={replace} />}
      />
    </>
  );
}

function ProQuoteRow({
  quote,
  onReplace,
}: {
  quote: ServiceQuote;
  onReplace: (next: ServiceQuote) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useState<string | null>(null);
  const displayStatus = optimistic ?? quote.status;

  const requestChange = (status: string) => {
    if (status === displayStatus) return;
    setPendingStatus(status);
  };

  const confirm = async () => {
    if (!pendingStatus) return;
    const status = pendingStatus;
    const previous = quote.status;
    setPendingStatus(null);
    setOptimistic(status);
    setBusy(true);
    const r = await callFn<{ id: string; status: string }>("quotes-update-status", {
      id: quote.id,
      status,
    });
    if (r.error) {
      // Concurrency: if server has a different state, refresh from server.
      const fresh = await callFn<{ id: string; status: string }>("quote-get", { id: quote.id });
      const truth = fresh.data?.status ?? previous;
      setOptimistic(null);
      onReplace({ ...quote, status: truth });
      setBusy(false);
      if (truth !== previous) {
        toast.message("Status alterado por outra pessoa", {
          description: `Sua mudança não foi aplicada. Estado atual: ${statusLabel(truth)}.`,
        });
      } else {
        toast.error(r.error);
      }
      return;
    }
    // Revalidate to detect concurrent admin changes.
    const fresh = await callFn<{ id: string; status: string }>("quote-get", { id: quote.id });
    const finalStatus = fresh.data?.status ?? r.data?.status ?? status;
    setOptimistic(null);
    onReplace({ ...quote, status: finalStatus });
    setBusy(false);
    if (finalStatus !== status) {
      toast.message("Status alterado por outra pessoa", {
        description: `Sua mudança não foi aplicada. Estado atual: ${statusLabel(finalStatus)}.`,
      });
    } else {
      toast.success("Status atualizado");
    }
  };

  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{quote.client_name}</p>
          <p className="text-xs text-muted-foreground">
            {quote.client_email ?? "—"} · {quote.client_phone ?? "—"}
          </p>
        </div>
        <QuoteStatusBadge status={displayStatus} />
      </div>
      <p className="mt-2 text-sm">{quote.message}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Select value={displayStatus} onValueChange={requestChange} disabled={busy}>
          <SelectTrigger className="h-9 w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="new">Novo</SelectItem>
            <SelectItem value="contacted">Em contato</SelectItem>
            <SelectItem value="closed">Concluído</SelectItem>
          </SelectContent>
        </Select>
        {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        {quote.client_phone && (
          <a
            href={`https://wa.me/${quote.client_phone.replace(/\D/g, "")}?text=${encodeURIComponent(
              `Olá ${quote.client_name}, tudo bem? Sou o profissional do *RCS Prime Service* respondendo à sua solicitação de orçamento:\n\n` +
                `> _"${quote.message}"_\n\n` +
                `Estou à disposição para te passar os valores e agendar o serviço!`,
            )}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button
              size="sm"
              className="bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
            >
              <MessageCircle className="mr-2 h-4 w-4" /> Responder no WhatsApp
            </Button>
          </a>
        )}
      </div>

      <AlertDialog
        open={pendingStatus !== null}
        onOpenChange={(o) => {
          if (!o) setPendingStatus(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar mudança de status</AlertDialogTitle>
            <AlertDialogDescription>
              Mudar de <strong>{statusLabel(displayStatus)}</strong> para{" "}
              <strong>{pendingStatus ? statusLabel(pendingStatus) : ""}</strong>?
              {pendingStatus === "closed" &&
                " Pedidos concluídos não podem voltar para outros estados."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirm}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function AdminDashboard() {
  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold">Painel admin</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Use as opções da barra lateral para gerenciar usuários, profissionais e configurações da
        plataforma.
      </p>
      <div className="mt-4 flex gap-3">
        <Link to="/admin/users">
          <Button>Gerenciar usuários</Button>
        </Link>
        <Link to="/admin/settings">
          <Button variant="outline">Configurações</Button>
        </Link>
      </div>
    </Card>
  );
}
