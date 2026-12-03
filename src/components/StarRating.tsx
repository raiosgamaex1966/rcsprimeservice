import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value: number;
  onChange?: (next: number) => void;
  size?: "sm" | "md" | "lg";
  readOnly?: boolean;
  className?: string;
  ariaLabel?: string;
};

const SIZE = { sm: "h-4 w-4", md: "h-5 w-5", lg: "h-7 w-7" } as const;

export function StarRating({ value, onChange, size = "md", readOnly = false, className, ariaLabel }: Props) {
  const interactive = !readOnly && typeof onChange === "function";
  return (
    <div role={interactive ? "radiogroup" : "img"} aria-label={ariaLabel ?? `Avaliação ${value} de 5`} className={cn("inline-flex items-center gap-1", className)}>
      {[1, 2, 3, 4, 5].map((n) => {
        const active = n <= Math.round(value);
        const Icon = (
          <Star
            className={cn(
              SIZE[size],
              "transition-colors",
              active ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/40",
            )}
          />
        );
        if (!interactive) return <span key={n}>{Icon}</span>;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} estrela${n > 1 ? "s" : ""}`}
            onClick={() => onChange?.(n)}
            className="rounded-md p-0.5 outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
          >
            {Icon}
          </button>
        );
      })}
    </div>
  );
}
