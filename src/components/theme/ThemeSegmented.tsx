import { Sun, Moon, Monitor } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTheme, type Theme } from "./ThemeProvider";
import { cn } from "@/lib/utils";

type Props = {
  className?: string;
  /** When true, show only icons (no labels) — useful for tight contexts. */
  iconOnly?: boolean;
};

/**
 * Segmented theme picker (Light / Dark / System) for use inside the sidebar.
 *
 * Visual contract:
 * - Pill-shaped track with three equal segments
 * - Active segment uses the elevated card surface; inactive segments are flat
 * - Honors the design tokens (no hardcoded colors)
 */
export function ThemeSegmented({ className, iconOnly = false }: Props) {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();

  const options: { value: Theme; label: string; icon: typeof Sun }[] = [
    { value: "light", label: t("theme.light"), icon: Sun },
    { value: "dark", label: t("theme.dark"), icon: Moon },
    { value: "system", label: t("theme.system"), icon: Monitor },
  ];

  return (
    <div
      role="radiogroup"
      aria-label={t("theme.appearance")}
      className={cn(
        "inline-flex w-full items-center gap-1 rounded-full border border-sidebar-border bg-sidebar-accent/40 p-1",
        className,
      )}
    >
      {options.map((opt) => {
        const active = theme === opt.value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={opt.label}
            onClick={() => setTheme(opt.value)}
            className={cn(
              "group inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-200",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              active
                ? "bg-card text-foreground shadow-[var(--shadow-sm)]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon
              className={cn(
                "h-3.5 w-3.5 shrink-0 transition-transform",
                active ? "scale-110" : "group-hover:scale-110",
              )}
            />
            {!iconOnly && <span>{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
