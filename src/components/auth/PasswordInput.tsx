import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff, Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { PASSWORD_RULES, evaluatePassword, type PasswordRuleId } from "@/lib/password";

type Props = {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  showChecklist?: boolean;
  showStrength?: boolean;
  autoComplete?: string;
  placeholder?: string;
  disabled?: boolean;
};

export const PasswordInput = forwardRef<HTMLInputElement, Props>(function PasswordInput(
  {
    id,
    label,
    value,
    onChange,
    showChecklist = true,
    showStrength = true,
    autoComplete = "new-password",
    placeholder,
    disabled,
  },
  ref,
) {
  const { t } = useTranslation();
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = useState(false);
  const evalResult = evaluatePassword(value);

  const finalLabel = label ?? t("auth.password");
  const finalPlaceholder = placeholder ?? t("auth.newPasswordPlaceholder");

  const strengthLabel =
    value.length === 0
      ? ""
      : evalResult.strength === "strong"
        ? t("password.strengthStrong")
        : evalResult.strength === "medium"
          ? t("password.strengthMedium")
          : t("password.strengthWeak");

  const strengthColor =
    evalResult.strength === "strong"
      ? "bg-success"
      : evalResult.strength === "medium"
        ? "bg-warning"
        : "bg-destructive";

  const ruleLabels: Record<PasswordRuleId, string> = {
    length: t("password.rules.length"),
    uppercase: t("password.rules.uppercase"),
    lowercase: t("password.rules.lowercase"),
    number: t("password.rules.number"),
    special: t("password.rules.special"),
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={inputId}>{finalLabel}</Label>
        {showStrength && value.length > 0 && (
          <span
            className={cn(
              "text-xs font-medium",
              evalResult.strength === "strong"
                ? "text-success"
                : evalResult.strength === "medium"
                  ? "text-warning"
                  : "text-destructive",
            )}
            aria-live="polite"
          >
            {strengthLabel}
          </span>
        )}
      </div>

      <div className="relative">
        <Input
          ref={ref}
          id={inputId}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={finalPlaceholder}
          disabled={disabled}
          className="pr-10"
          aria-describedby={showChecklist ? `${inputId}-rules` : undefined}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-r-md"
          aria-label={visible ? t("password.hide") : t("password.show")}
          tabIndex={-1}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>

      {showStrength && value.length > 0 && (
        <div className="flex gap-1" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className={cn(
                "h-1 flex-1 rounded-full transition-colors",
                i < evalResult.score ? strengthColor : "bg-muted",
              )}
            />
          ))}
        </div>
      )}

      {showChecklist && value.length > 0 && (
        <ul id={`${inputId}-rules`} className="mt-2 space-y-1">
          {PASSWORD_RULES.map((rule) => {
            const ok = rule.test(value);
            return (
              <li
                key={rule.id}
                className={cn(
                  "flex items-center gap-2 text-xs transition-colors",
                  ok ? "text-success" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded-full border",
                    ok
                      ? "border-success/40 bg-success/10"
                      : "border-border bg-muted",
                  )}
                >
                  {ok ? (
                    <Check className="h-3 w-3" strokeWidth={3} />
                  ) : (
                    <X className="h-3 w-3 text-muted-foreground/60" strokeWidth={2.5} />
                  )}
                </span>
                {ruleLabels[rule.id]}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});
