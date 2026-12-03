import { ChevronLeft, ChevronRight } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

type Props = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: readonly number[];
  hidePageSize?: boolean;
  disabled?: boolean;
  className?: string;
  itemLabel?: { singular: string; plural: string };
};

function buildPageList(current: number, totalPages: number): (number | "…")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | "…")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) pages.push("…");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 1) pages.push("…");
  pages.push(totalPages);
  return pages;
}

export function DataPagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  hidePageSize = false,
  disabled = false,
  className,
  itemLabel,
}: Props) {
  const { t } = useTranslation();
  const labels = itemLabel ?? { singular: "registro", plural: "registros" };
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const from = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, total);

  if (total <= pageSize && hidePageSize) return null;

  const pages = buildPageList(safePage, totalPages);
  const unit = total === 1 ? labels.singular : labels.plural;

  return (
    <div
      className={cn(
        "mt-4 flex flex-col-reverse items-stretch justify-between gap-3 px-1 text-sm sm:flex-row sm:items-center",
        className,
      )}
      role="navigation"
      aria-label={t("pagination.ariaNav")}
    >
      <div className="flex items-center gap-3 text-muted-foreground">
        <span aria-live="polite">
          {total === 0 ? (
            t("pagination.noneFound", { unit: labels.singular })
          ) : (
            <Trans
              i18nKey="pagination.showingRange"
              values={{ from, to, total, unit }}
              components={{ strong: <span className="font-medium text-foreground" /> }}
            />
          )}
        </span>
        {!hidePageSize && onPageSizeChange && (
          <div className="hidden items-center gap-2 sm:flex">
            <span className="text-xs">{t("pagination.perPage")}</span>
            <Select
              value={String(pageSize)}
              disabled={disabled}
              onValueChange={(v) => onPageSizeChange(Number(v))}
            >
              <SelectTrigger className="h-8 w-[72px]" aria-label={t("pagination.ariaPerPage")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((opt) => (
                  <SelectItem key={opt} value={String(opt)}>
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-1">
        <Button
          variant="outline"
          size="sm"
          className="h-8 px-2"
          disabled={disabled || safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label={t("pagination.ariaPrev")}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="ml-1 hidden sm:inline">{t("pagination.previous")}</span>
        </Button>

        <div className="hidden items-center gap-1 md:flex">
          {pages.map((p, i) =>
            p === "…" ? (
              <span
                key={`ellipsis-${i}`}
                className="px-1.5 text-xs text-muted-foreground"
                aria-hidden="true"
              >
                …
              </span>
            ) : (
              <Button
                key={p}
                variant={p === safePage ? "default" : "ghost"}
                size="sm"
                className="h-8 min-w-8 px-2"
                disabled={disabled}
                aria-label={t("pagination.ariaGoTo", { page: p })}
                aria-current={p === safePage ? "page" : undefined}
                onClick={() => onPageChange(p)}
              >
                {p}
              </Button>
            ),
          )}
        </div>

        <span className="px-2 text-xs text-muted-foreground md:hidden">
          {safePage} / {totalPages}
        </span>

        <Button
          variant="outline"
          size="sm"
          className="h-8 px-2"
          disabled={disabled || safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label={t("pagination.ariaNext")}
        >
          <span className="mr-1 hidden sm:inline">{t("pagination.next")}</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
