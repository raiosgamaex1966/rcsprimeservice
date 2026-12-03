import { useTranslation } from "react-i18next";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Check } from "lucide-react";
import { SUPPORTED_LANGS, type SupportedLang } from "@/i18n";

const FLAGS: Record<SupportedLang, string> = {
  "pt-BR": "br",
  en: "us",
  es: "es",
};

const LABEL_KEYS: Record<SupportedLang, string> = {
  "pt-BR": "language.pt-BR",
  en: "language.en",
  es: "language.es",
};

/**
 * Seletor de idioma global (header). Usa flagcdn.com para bandeiras
 * (sem assets locais) e persiste a escolha via i18next-browser-languagedetector.
 */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();

  // Normaliza o idioma corrente para um dos suportados.
  const current: SupportedLang =
    (SUPPORTED_LANGS as readonly string[]).includes(i18n.resolvedLanguage ?? "")
      ? (i18n.resolvedLanguage as SupportedLang)
      : "pt-BR";

  const flag = FLAGS[current];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("language.switcherAria")}
          className="h-9 w-9 text-muted-foreground hover:text-foreground"
        >
          {/* Bandeira em destaque; ícone como fallback se a imagem não carregar */}
          <img
            src={`https://flagcdn.com/w80/${flag}.png`}
            srcSet={`https://flagcdn.com/w160/${flag}.png 2x`}
            alt=""
            aria-hidden
            className="h-5 w-5 rounded-full object-cover ring-1 ring-border shadow-sm"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          <Languages className="hidden h-4 w-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-xs">{t("language.label")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {SUPPORTED_LANGS.map((code) => {
          const active = code === current;
          return (
            <DropdownMenuItem
              key={code}
              onClick={() => {
                if (!active) i18n.changeLanguage(code);
              }}
              className="cursor-pointer"
            >
              <img
                src={`https://flagcdn.com/w80/${FLAGS[code]}.png`}
                srcSet={`https://flagcdn.com/w160/${FLAGS[code]}.png 2x`}
                alt=""
                aria-hidden
                className="mr-2 h-4 w-4 rounded-full object-cover ring-1 ring-border"
              />
              <span className="flex-1">{t(LABEL_KEYS[code])}</span>
              {active && <Check className="h-3.5 w-3.5 text-primary" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
