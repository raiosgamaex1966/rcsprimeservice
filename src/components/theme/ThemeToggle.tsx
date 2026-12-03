import { Moon, Sun, Monitor, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme, type Theme } from "./ThemeProvider";
import { cn } from "@/lib/utils";

type Props = {
  className?: string;
  align?: "start" | "center" | "end";
};

export function ThemeToggle({ className, align = "end" }: Props) {
  const { t } = useTranslation();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("theme.toggleAria")}
          className={cn("h-9 w-9 text-muted-foreground hover:text-foreground", className)}
        >
          <Sun
            className={cn(
              "h-[1.1rem] w-[1.1rem] transition-all duration-300",
              isDark ? "scale-0 -rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100",
            )}
          />
          <Moon
            className={cn(
              "absolute h-[1.1rem] w-[1.1rem] transition-all duration-300",
              isDark ? "scale-100 rotate-0 opacity-100" : "scale-0 rotate-90 opacity-0",
            )}
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-44">
        <DropdownMenuLabel className="text-xs">{t("theme.appearance")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <ThemeItem current={theme} value="light" label={t("theme.light")} icon={<Sun className="h-4 w-4" />} onSelect={setTheme} />
        <ThemeItem current={theme} value="dark" label={t("theme.dark")} icon={<Moon className="h-4 w-4" />} onSelect={setTheme} />
        <ThemeItem
          current={theme}
          value="system"
          label={t("theme.system")}
          icon={<Monitor className="h-4 w-4" />}
          onSelect={setTheme}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeItem({
  current,
  value,
  label,
  icon,
  onSelect,
}: {
  current: Theme;
  value: Theme;
  label: string;
  icon: React.ReactNode;
  onSelect: (t: Theme) => void;
}) {
  const active = current === value;
  return (
    <DropdownMenuItem onClick={() => onSelect(value)} className="cursor-pointer">
      <span className="text-muted-foreground">{icon}</span>
      <span className="ml-2 flex-1">{label}</span>
      {active && <Check className="h-3.5 w-3.5 text-primary" />}
    </DropdownMenuItem>
  );
}
