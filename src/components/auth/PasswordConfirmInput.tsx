import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff, Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Props = {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  compareTo: string;
  autoComplete?: string;
  placeholder?: string;
  disabled?: boolean;
};

export const PasswordConfirmInput = forwardRef<HTMLInputElement, Props>(
  function PasswordConfirmInput(
    {
      id,
      label,
      value,
      onChange,
      compareTo,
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

    const finalLabel = label ?? t("password.confirmLabel");
    const finalPlaceholder = placeholder ?? t("password.confirmPlaceholder");

    const hasInput = value.length > 0 && compareTo.length > 0;
    const matches = hasInput && value === compareTo;
    const mismatch = hasInput && !matches;

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor={inputId}>{finalLabel}</Label>
          {hasInput && (
            <span
              className={cn(
                "flex items-center gap-1 text-xs font-medium",
                matches ? "text-success" : "text-destructive",
              )}
              aria-live="polite"
            >
              {matches ? (
                <>
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  {t("password.match")}
                </>
              ) : (
                <>
                  <X className="h-3.5 w-3.5" strokeWidth={3} />
                  {t("password.mismatch")}
                </>
              )}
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
            aria-invalid={mismatch || undefined}
            className={cn(
              "pr-10 transition-colors",
              matches && "border-success focus-visible:ring-success",
              mismatch && "border-destructive focus-visible:ring-destructive",
            )}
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
      </div>
    );
  },
);
