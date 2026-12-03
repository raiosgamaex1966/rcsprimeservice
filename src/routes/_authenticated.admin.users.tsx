import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { translateError } from "@/lib/errors";
import { useEffect, useState } from "react";
import {
  ShieldCheck,
  ShieldOff,
  Loader2,
  UserX,
  UserCheck,
  Trash2,
  MoreHorizontal,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Trans, useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/auth/AuthProvider";
import { callFn } from "@/lib/api";
import { UserAvatar } from "@/components/UserAvatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DataPagination } from "@/components/DataPagination";

type PlatformUser = {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  deactivated_at: string | null;
  tenant_id: string;
  tenant_name: string | null;
  is_global_admin: boolean;
  is_self: boolean;
};

type UsersListResponse = {
  rows: PlatformUser[];
  total: number;
  page: number;
  pageSize: number;
};

type RoleAction = "promote" | "demote";
type LifecycleAction = "deactivate" | "reactivate" | "delete";

type Pending =
  | { kind: "role"; user: PlatformUser; action: RoleAction }
  | {
      kind: "lifecycle";
      user: PlatformUser;
      action: LifecycleAction;
      typed: string;
      reason: string;
    };

export const Route = createFileRoute("/_authenticated/admin/users")({
  component: AdminUsersPage,
});

function AdminUsersPage() {
  const { t, i18n } = useTranslation();
  const { isGlobalAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    if (!authLoading && !isGlobalAdmin) {
      toast.error(t("admin.users.restricted"));
      navigate({ to: "/dashboard" });
    }
  }, [authLoading, isGlobalAdmin, navigate, t]);

  const load = async (
    term: string | undefined,
    pageArg: number,
    pageSizeArg: number,
  ) => {
    setLoading(true);
    const res = await callFn<UsersListResponse>("users-list", {
      search: term ?? null,
      page: pageArg,
      pageSize: pageSizeArg,
    });
    if (res.error) {
      toast.error(translateError(res.errorPayload ?? res.error));
    } else {
      setUsers(res.data?.rows ?? []);
      setTotal(res.data?.total ?? 0);
    }
    setLoading(false);
  };

  const reload = () => load(search.trim() || undefined, page, pageSize);

  useEffect(() => {
    if (!isGlobalAdmin) return;
    const tm = setTimeout(() => {
      setPage(1);
      load(search.trim() || undefined, 1, pageSize);
    }, 300);
    return () => clearTimeout(tm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, isGlobalAdmin]);

  useEffect(() => {
    if (!isGlobalAdmin) return;
    load(search.trim() || undefined, page, pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, isGlobalAdmin]);

  const confirmAction = async () => {
    if (!pending) return;

    if (pending.kind === "role") {
      const { user, action } = pending;
      setBusyId(user.id);
      setPending(null);
      const res = await callFn<unknown>("users-promote-admin", {
        userId: user.id,
        action,
      });
      setBusyId(null);
      if (res.error) {
        toast.error(translateError(res.errorPayload ?? res.error));
        return;
      }
      toast.success(action === "promote" ? t("admin.users.toasts.promoted") : t("admin.users.toasts.demoted"));
      reload();
      return;
    }

    const { user, action, typed, reason } = pending;
    if (action === "delete" && typed !== user.email) {
      toast.error(t("admin.users.toasts.confirmMismatch"));
      return;
    }

    setBusyId(user.id);
    setPending(null);
    const payload: Record<string, unknown> = {
      userId: user.id,
      action,
      confirm: true,
    };
    if (action === "deactivate" && reason.trim().length > 0) {
      payload.reason = reason.trim().slice(0, 500);
    }
    const res = await callFn<unknown>("users-deactivate", payload);
    setBusyId(null);
    if (res.error) {
      toast.error(translateError(res.errorPayload ?? res.error));
      return;
    }
    toast.success(
      action === "deactivate"
        ? t("admin.users.toasts.deactivated")
        : action === "reactivate"
        ? t("admin.users.toasts.reactivated")
        : t("admin.users.toasts.deleted"),
    );
    reload();
  };

  if (authLoading || !isGlobalAdmin) {
    return (
      <div className="flex h-full items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const activeUsers = users.filter((u) => !u.deactivated_at);
  const adminCount = activeUsers.filter((u) => u.is_global_admin).length;
  const formatDate = (d: string) => new Date(d).toLocaleDateString(i18n.language);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {t("admin.users.title")}
          </h1>
          <Badge variant="outline" className="border-primary/30 bg-primary-soft text-primary">
            {t("dashboard.globalAdmin")}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{t("admin.users.subtitle")}</p>
      </div>

      <Card className="border-border/60 p-3 shadow-[var(--shadow-sm)] sm:p-4">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="text-sm text-muted-foreground">
            <Trans
              i18nKey="admin.users.total"
              values={{ count: total }}
              components={{ strong: <span className="font-medium text-foreground" /> }}
            />
          </div>
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t("admin.users.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div className="space-y-2 sm:hidden">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-lg border border-border/60 p-3">
                <Skeleton className="mb-2 h-5 w-40" />
                <Skeleton className="h-4 w-28" />
              </div>
            ))
          ) : users.length === 0 ? (
            <div className="rounded-lg border border-border/60 py-12 text-center text-sm text-muted-foreground">
              {t("admin.users.noUsers")}
            </div>
          ) : (
            users.map((u) => {
              const isBusy = busyId === u.id;
              const isLastAdmin = u.is_global_admin && !u.deactivated_at && adminCount <= 1;
              const isDeactivated = !!u.deactivated_at;
              return (
                <div
                  key={u.id}
                  className="rounded-lg border border-border/60 bg-card p-3 shadow-[var(--shadow-sm)]"
                >
                  <div className="flex items-start gap-3">
                    <UserAvatar
                      name={u.full_name}
                      email={u.email}
                      url={u.avatar_url}
                      className="h-10 w-10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium text-foreground">
                          {u.full_name || "—"}
                        </span>
                        {u.is_self && (
                          <span className="text-xs text-muted-foreground">{t("admin.users.you")}</span>
                        )}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">{u.email}</div>
                      <div className="mt-1 truncate text-[11px] text-muted-foreground">
                        {u.tenant_name ?? "—"} · {formatDate(u.created_at)}
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-9 w-9 shrink-0"
                          disabled={isBusy || u.is_self}
                          aria-label={t("admin.users.actions.moreAria")}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        <DropdownMenuLabel>{t("admin.users.actions.account")}</DropdownMenuLabel>
                        {isDeactivated ? (
                          <DropdownMenuItem
                            onClick={() =>
                              setPending({ kind: "lifecycle", user: u, action: "reactivate", typed: "", reason: "" })
                            }
                          >
                            <UserCheck className="mr-2 h-4 w-4 text-success" />
                            {t("admin.users.actions.reactivate")}
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            disabled={isLastAdmin}
                            onClick={() =>
                              setPending({ kind: "lifecycle", user: u, action: "deactivate", typed: "", reason: "" })
                            }
                          >
                            <UserX className="mr-2 h-4 w-4 text-warning" />
                            {t("admin.users.actions.deactivate")}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          disabled={isLastAdmin}
                          className="text-destructive focus:text-destructive"
                          onClick={() =>
                            setPending({ kind: "lifecycle", user: u, action: "delete", typed: "", reason: "" })
                          }
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          {t("admin.users.actions.deletePerm")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isDeactivated ? (
                        <Badge variant="outline" className="border-destructive/40 text-destructive">
                          {t("admin.users.status.deactivated")}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-success/40 text-success">
                          {t("admin.users.status.active")}
                        </Badge>
                      )}
                      {u.is_global_admin ? (
                        <Badge className="border-transparent bg-primary text-primary-foreground">
                          <ShieldCheck className="mr-1 h-3 w-3" />
                          {t("admin.users.role.admin")}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-border text-muted-foreground">
                          {t("admin.users.role.owner")}
                        </Badge>
                      )}
                    </div>
                    {!isDeactivated && (u.is_global_admin ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isBusy || u.is_self || isLastAdmin}
                        onClick={() => setPending({ kind: "role", user: u, action: "demote" })}
                      >
                        {isBusy ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <ShieldOff className="mr-2 h-3.5 w-3.5" />}
                        {t("admin.users.actions.demote")}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        disabled={isBusy}
                        onClick={() => setPending({ kind: "role", user: u, action: "promote" })}
                      >
                        {isBusy ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="mr-2 h-3.5 w-3.5" />}
                        {t("admin.users.actions.promote")}
                      </Button>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden overflow-x-auto rounded-lg border border-border/60 sm:block">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="font-medium">{t("admin.users.columns.user")}</TableHead>
                <TableHead className="font-medium">{t("admin.users.columns.workspace")}</TableHead>
                <TableHead className="font-medium">{t("admin.users.columns.registeredAt")}</TableHead>
                <TableHead className="font-medium">{t("admin.users.columns.status")}</TableHead>
                <TableHead className="font-medium">{t("admin.users.columns.role")}</TableHead>
                <TableHead className="w-[220px] text-right font-medium">{t("admin.users.columns.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                    <TableCell><Skeleton className="ml-auto h-8 w-32" /></TableCell>
                  </TableRow>
                ))
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center text-sm text-muted-foreground">
                    {t("admin.users.noUsers")}
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u) => {
                  const isBusy = busyId === u.id;
                  const isLastAdmin = u.is_global_admin && !u.deactivated_at && adminCount <= 1;
                  const isDeactivated = !!u.deactivated_at;
                  return (
                    <TableRow key={u.id} className="hover:bg-muted/30">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <TooltipProvider delayDuration={150}>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex">
                                  <UserAvatar
                                    name={u.full_name}
                                    email={u.email}
                                    url={u.avatar_url}
                                    className="h-8 w-8"
                                  />
                                </span>
                              </TooltipTrigger>
                              <TooltipContent side="right">
                                {u.full_name || u.email || t("profile.noName")}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                          <div className="min-w-0">
                            <div className="font-medium text-foreground">
                              {u.full_name || "—"}
                              {u.is_self && (
                                <span className="ml-2 text-xs text-muted-foreground">{t("admin.users.you")}</span>
                              )}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">{u.email}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {u.tenant_name ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatDate(u.created_at)}</TableCell>
                      <TableCell>
                        {isDeactivated ? (
                          <Badge variant="outline" className="border-destructive/40 text-destructive">
                            {t("admin.users.status.deactivated")}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-success/40 text-success">
                            {t("admin.users.status.active")}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {u.is_global_admin ? (
                          <Badge className="border-transparent bg-primary text-primary-foreground">
                            <ShieldCheck className="mr-1 h-3 w-3" />
                            {t("admin.users.role.admin")}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-border text-muted-foreground">
                            {t("admin.users.role.owner")}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!isDeactivated && (u.is_global_admin ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isBusy || u.is_self || isLastAdmin}
                              onClick={() => setPending({ kind: "role", user: u, action: "demote" })}
                            >
                              {isBusy ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <ShieldOff className="mr-2 h-3.5 w-3.5" />}
                              {t("admin.users.actions.demote")}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              disabled={isBusy}
                              onClick={() => setPending({ kind: "role", user: u, action: "promote" })}
                            >
                              {isBusy ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="mr-2 h-3.5 w-3.5" />}
                              {t("admin.users.actions.promote")}
                            </Button>
                          ))}

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={isBusy || u.is_self}
                                title={t("admin.users.actions.moreAria")}
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuLabel>{t("admin.users.actions.account")}</DropdownMenuLabel>
                              {isDeactivated ? (
                                <DropdownMenuItem
                                  onClick={() =>
                                    setPending({ kind: "lifecycle", user: u, action: "reactivate", typed: "", reason: "" })
                                  }
                                >
                                  <UserCheck className="mr-2 h-4 w-4 text-success" />
                                  {t("admin.users.actions.reactivate")}
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  disabled={isLastAdmin}
                                  onClick={() =>
                                    setPending({ kind: "lifecycle", user: u, action: "deactivate", typed: "", reason: "" })
                                  }
                                >
                                  <UserX className="mr-2 h-4 w-4 text-warning" />
                                  {t("admin.users.actions.deactivate")}
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                disabled={isLastAdmin}
                                className="text-destructive focus:text-destructive"
                                onClick={() =>
                                  setPending({ kind: "lifecycle", user: u, action: "delete", typed: "", reason: "" })
                                }
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                {t("admin.users.actions.deletePerm")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <DataPagination
          page={page}
          pageSize={pageSize}
          total={total}
          disabled={loading}
          itemLabel={{ singular: t("admin.users.pagination.singular"), plural: t("admin.users.pagination.plural") }}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </Card>

      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          {pending?.kind === "role" ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {pending.action === "promote"
                    ? t("admin.users.dialogs.promoteTitle")
                    : t("admin.users.dialogs.demoteTitle")}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {pending.action === "promote"
                    ? t("admin.users.dialogs.promoteDesc", { name: pending.user.email })
                    : t("admin.users.dialogs.demoteDesc", { name: pending.user.email })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={confirmAction}
                  className={
                    pending.action === "demote"
                      ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      : undefined
                  }
                >
                  {t("admin.users.dialogs.confirm")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : pending?.kind === "lifecycle" ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {pending.action === "deactivate"
                    ? t("admin.users.dialogs.deactivateTitle")
                    : pending.action === "reactivate"
                    ? t("admin.users.dialogs.reactivateTitle")
                    : t("admin.users.dialogs.deleteTitle")}
                </AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="space-y-3">
                    {pending.action === "deactivate" && (
                      <>
                        <p>{t("admin.users.dialogs.deactivateDesc", { name: pending.user.email })}</p>
                        <div className="space-y-1.5">
                          <Label htmlFor="deact-reason" className="text-xs font-medium">
                            {t("admin.users.dialogs.reasonLabel")}
                          </Label>
                          <Textarea
                            id="deact-reason"
                            value={pending.reason}
                            maxLength={500}
                            rows={3}
                            placeholder={t("admin.users.dialogs.reasonPlaceholder")}
                            onChange={(e) =>
                              setPending({ ...pending, reason: e.target.value })
                            }
                          />
                          <p className="text-right text-[10px] text-muted-foreground">
                            {pending.reason.length}/500
                          </p>
                        </div>
                      </>
                    )}
                    {pending.action === "reactivate" && (
                      <p>{t("admin.users.dialogs.reactivateDesc", { name: pending.user.email })}</p>
                    )}
                    {pending.action === "delete" && (
                      <>
                        <p className="text-destructive">
                          <Trans
                            i18nKey="admin.users.dialogs.deleteDesc"
                            values={{ email: pending.user.email }}
                            components={{ strong: <strong /> }}
                          />
                        </p>
                        <Input
                          autoFocus
                          value={pending.typed}
                          onChange={(e) =>
                            setPending({ ...pending, typed: e.target.value })
                          }
                          placeholder={pending.user.email ?? ""}
                        />
                      </>
                    )}
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={confirmAction}
                  disabled={
                    pending.action === "delete" && pending.typed !== pending.user.email
                  }
                  className={
                    pending.action === "delete" || pending.action === "deactivate"
                      ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      : undefined
                  }
                >
                  {pending.action === "delete"
                    ? t("admin.users.actions.deletePerm")
                    : pending.action === "deactivate"
                    ? t("admin.users.actions.deactivate")
                    : t("admin.users.actions.reactivate")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          ) : null}
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
