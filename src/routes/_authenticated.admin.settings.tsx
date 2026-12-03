import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Settings, ShieldAlert, History } from "lucide-react";
import { toast } from "sonner";
import { Trans, useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { UserAvatar } from "@/components/UserAvatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DataPagination } from "@/components/DataPagination";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  component: AdminSettingsPage,
});

type AppSettings = {
  allow_registration: boolean;
  updated_at: string;
  updated_by: string | null;
};

type AuditEntry = {
  id: string;
  changed_by: string | null;
  changed_at: string;
  field: string;
  old_value: unknown;
  new_value: unknown;
  reason: string | null;
};

type ChangerProfile = {
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
};

function AdminSettingsPage() {
  const { t, i18n } = useTranslation();
  const { isGlobalAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPageSize, setAuditPageSize] = useState(10);
  const [changers, setChangers] = useState<Record<string, ChangerProfile>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!authLoading && !isGlobalAdmin) {
      toast.error(t("admin.users.restricted"));
      navigate({ to: "/dashboard" });
    }
  }, [authLoading, isGlobalAdmin, navigate, t]);

  const load = async (pageArg = auditPage, pageSizeArg = auditPageSize) => {
    setLoading(true);
    const from = (pageArg - 1) * pageSizeArg;
    const to = from + pageSizeArg - 1;
    const [s, a] = await Promise.all([
      supabase
        .from("app_settings")
        .select("allow_registration, updated_at, updated_by")
        .eq("id", true)
        .maybeSingle(),
      supabase
        .from("app_settings_audit")
        .select("id, changed_by, changed_at, field, old_value, new_value, reason", {
          count: "exact",
        })
        .order("changed_at", { ascending: false })
        .range(from, to),
    ]);
    if (s.error) toast.error(t("admin.settings.toasts.loadSettings"));
    if (a.error) toast.error(t("admin.settings.toasts.loadHistory"));
    setSettings(s.data as AppSettings | null);
    const auditRows = (a.data ?? []) as AuditEntry[];
    setAudit(auditRows);
    setAuditTotal(a.count ?? 0);

    const ids = Array.from(
      new Set(auditRows.map((r) => r.changed_by).filter((v): v is string => !!v)),
    );
    if (ids.length > 0) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, full_name, email, avatar_url")
        .in("id", ids);
      const map: Record<string, ChangerProfile> = {};
      (profs ?? []).forEach((p) => {
        map[p.id] = {
          full_name: p.full_name,
          email: p.email,
          avatar_url: (p as { avatar_url: string | null }).avatar_url ?? null,
        };
      });
      setChangers((prev) => ({ ...prev, ...map }));
    }
    setLoading(false);
  };

  useEffect(() => {
    if (isGlobalAdmin) load(auditPage, auditPageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGlobalAdmin, auditPage, auditPageSize]);

  const handleToggle = async (next: boolean) => {
    if (!settings) return;
    setSaving(true);
    const { data, error } = await supabase.rpc("set_allow_registration", {
      _allow: next,
      _reason: reason.trim() ? reason.trim() : undefined,
    });
    setSaving(false);
    if (error) {
      toast.error(
        error.message === "forbidden"
          ? t("admin.settings.toasts.forbidden")
          : t("admin.settings.toasts.updateFailed"),
      );
      return;
    }
    toast.success(
      data === true
        ? t("admin.settings.toasts.enabled")
        : t("admin.settings.toasts.disabled"),
    );
    setReason("");
    load();
  };

  if (authLoading || !isGlobalAdmin) {
    return (
      <div className="flex h-full items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const allow = settings?.allow_registration ?? true;
  const formatDateTime = (d: string) => new Date(d).toLocaleString(i18n.language);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {t("admin.settings.title")}
          </h1>
          <Badge variant="outline" className="border-primary/30 bg-primary-soft text-primary">
            {t("dashboard.globalAdmin")}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{t("admin.settings.subtitle")}</p>
      </div>

      <Card className="border-border/60 p-4 shadow-[var(--shadow-sm)] sm:p-6">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 rounded-lg border border-border/60 bg-muted/30 p-4">
              <div className="flex flex-1 items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                  <Settings className="h-4 w-4" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="allow-registration" className="text-sm font-medium">
                    {t("admin.settings.allowRegistration")}
                  </Label>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {t("admin.settings.allowRegistrationDesc")}
                  </p>
                  {settings?.updated_at && (
                    <p className="text-[11px] text-muted-foreground">
                      {t("admin.settings.lastUpdated", { date: formatDateTime(settings.updated_at) })}
                    </p>
                  )}
                </div>
              </div>
              <Switch
                id="allow-registration"
                checked={allow}
                disabled={saving}
                onCheckedChange={handleToggle}
                aria-label={t("admin.settings.allowRegistration")}
              />
            </div>

            {!allow && (
              <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/5 p-3 text-xs text-foreground">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <span>
                  <Trans
                    i18nKey="admin.settings.disabledWarning"
                    components={{ strong: <strong /> }}
                  />
                </span>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="reason" className="text-xs font-medium">
                {t("admin.settings.reasonLabel")}
              </Label>
              <Textarea
                id="reason"
                value={reason}
                maxLength={500}
                rows={2}
                placeholder={t("admin.settings.reasonPlaceholder")}
                onChange={(e) => setReason(e.target.value)}
              />
              <p className="text-right text-[10px] text-muted-foreground">
                {reason.length}/500
              </p>
            </div>
          </div>
        )}
      </Card>

      <Card className="mt-6 border-border/60 p-4 shadow-[var(--shadow-sm)]">
        <div className="mb-3 flex items-center gap-2 px-2 pt-1">
          <History className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">
            {t("admin.settings.history")}
          </h2>
          <span className="text-xs text-muted-foreground">
            {t("admin.settings.totalSuffix", { count: auditTotal })}
          </span>
        </div>
        <div className="overflow-x-auto rounded-lg border border-border/60">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="font-medium">{t("admin.settings.columns.when")}</TableHead>
                <TableHead className="font-medium">{t("admin.settings.columns.field")}</TableHead>
                <TableHead className="font-medium">{t("admin.settings.columns.fromTo")}</TableHead>
                <TableHead className="font-medium">{t("admin.settings.columns.reason")}</TableHead>
                <TableHead className="font-medium">{t("admin.settings.columns.by")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-28" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                  </TableRow>
                ))
              ) : audit.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center text-sm text-muted-foreground">
                    {t("admin.settings.noChanges")}
                  </TableCell>
                </TableRow>
              ) : (
                audit.map((row) => (
                  <TableRow key={row.id} className="hover:bg-muted/30">
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(row.changed_at)}
                    </TableCell>
                    <TableCell className="text-sm font-medium text-foreground">
                      {row.field}
                    </TableCell>
                    <TableCell className="text-sm">
                      <span className="text-muted-foreground">{String(row.old_value)}</span>
                      <span className="mx-1 text-muted-foreground">→</span>
                      <span className="font-medium text-foreground">{String(row.new_value)}</span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {row.reason ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {(() => {
                        if (!row.changed_by) {
                          return <span className="font-mono">system</span>;
                        }
                        const p = changers[row.changed_by];
                        const displayName = p?.full_name || p?.email || row.changed_by.slice(0, 8);
                        return (
                          <TooltipProvider delayDuration={150}>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex items-center gap-2">
                                  <UserAvatar
                                    name={p?.full_name}
                                    email={p?.email}
                                    url={p?.avatar_url}
                                    className="h-6 w-6"
                                  />
                                  <span className="max-w-[140px] truncate text-foreground">
                                    {displayName}
                                  </span>
                                </span>
                              </TooltipTrigger>
                              <TooltipContent side="left">
                                <div className="text-xs font-medium">
                                  {p?.full_name || t("profile.noName")}
                                </div>
                                {p?.email && (
                                  <div className="text-[11px] text-muted-foreground">{p.email}</div>
                                )}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        );
                      })()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <DataPagination
          page={auditPage}
          pageSize={auditPageSize}
          total={auditTotal}
          disabled={loading}
          itemLabel={{ singular: t("admin.settings.pagination.singular"), plural: t("admin.settings.pagination.plural") }}
          onPageChange={setAuditPage}
          onPageSizeChange={(size) => {
            setAuditPageSize(size);
            setAuditPage(1);
          }}
        />
      </Card>

      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate({ to: "/admin/users" })}
        className="mt-4 text-muted-foreground hover:text-foreground"
      >
        {t("admin.settings.backToUsers")}
      </Button>
    </div>
  );
}
