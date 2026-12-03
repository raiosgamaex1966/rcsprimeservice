import { useEffect, useId, useState } from "react";
import { RefreshCw, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Challenge = { a: number; b: number; expected: number };

type Props = {
  value: string;
  onChange: (value: string) => void;
  onChallengeChange: (challenge: Challenge) => void;
  disabled?: boolean;
};

function generateChallenge(): Challenge {
  const a = Math.floor(Math.random() * 8) + 2;
  const b = Math.floor(Math.random() * 8) + 2;
  return { a, b, expected: a + b };
}

export function HumanCheck({ value, onChange, onChallengeChange, disabled }: Props) {
  const { t } = useTranslation();
  const inputId = useId();
  const [challenge, setChallenge] = useState<Challenge | null>(null);

  useEffect(() => {
    if (challenge === null) {
      const next = generateChallenge();
      setChallenge(next);
      onChallengeChange(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge]);

  const refresh = () => {
    onChange("");
    const next = generateChallenge();
    setChallenge(next);
    onChallengeChange(next);
  };

  // Resposta correta? Útil para feedback visual e leitores de tela.
  const isCorrect =
    challenge !== null &&
    value.trim() !== "" &&
    Number.parseInt(value, 10) === challenge.expected;

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>{t("humanCheck.label")}</Label>
      <div className="flex items-center gap-2">
        {challenge ? (
          <div
            className="flex h-9 select-none items-center rounded-md border border-input bg-muted/40 px-3 text-sm font-medium tabular-nums"
            aria-label={t("humanCheck.challengeAria", { a: challenge.a, b: challenge.b })}
          >
            {challenge.a} + {challenge.b} =
          </div>
        ) : (
          <Skeleton className="h-9 w-24" />
        )}
        <div className="relative">
          <Input
            id={inputId}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            required
            maxLength={3}
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/[^\d-]/g, ""))}
            placeholder="?"
            disabled={disabled || !challenge}
            aria-invalid={value.trim() !== "" && !isCorrect ? true : undefined}
            className={cn(
              "w-20 pr-7 transition-colors",
              isCorrect &&
                "border-success bg-success/5 text-success focus-visible:ring-success/30",
            )}
          />
          {isCorrect && (
            <span
              className="pointer-events-none absolute inset-y-0 right-1.5 flex items-center text-success"
              aria-hidden
            >
              <Check className="h-4 w-4" strokeWidth={3} />
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={refresh}
          disabled={disabled || !challenge}
          aria-label={t("humanCheck.refresh")}
        >
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>
      <p
        className={cn(
          "text-xs transition-colors",
          isCorrect ? "text-success" : "text-muted-foreground",
        )}
        aria-live="polite"
      >
        {isCorrect ? t("humanCheck.success") : t("humanCheck.hint")}
      </p>
    </div>
  );
}
