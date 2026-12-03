// Configuração central do i18next.
// - Suporta pt-BR, en, es.
// - Detecta o idioma do navegador na primeira visita; persiste a escolha
//   em localStorage (chave i18nextLng) para visitas seguintes.
// - Fallback sempre PT-BR (idioma principal do produto).
// - Interpolação NÃO escapa: já estamos em React (que faz escape de XSS).
//
// IMPORTANTE: import isomorfismo SSR/CSR — o LanguageDetector só roda no
// browser. Em SSR ele simplesmente cai no fallbackLng, então o HTML inicial
// é renderizado em PT-BR e re-hidrata para o idioma correto no client.

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import ptBR from "./locales/pt-BR.json";
import en from "./locales/en.json";
import es from "./locales/es.json";

export const SUPPORTED_LANGS = ["pt-BR", "en", "es"] as const;
export type SupportedLang = (typeof SUPPORTED_LANGS)[number];

if (!i18n.isInitialized) {
  i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      resources: {
        "pt-BR": { translation: ptBR },
        en: { translation: en },
        es: { translation: es },
      },
      lng: typeof window === "undefined" ? "pt-BR" : undefined,
      fallbackLng: "pt-BR",
      load: "currentOnly",
      interpolation: { escapeValue: false },
      detection: {
        order: ["localStorage", "navigator", "htmlTag"],
        caches: ["localStorage"],
        lookupLocalStorage: "i18nextLng",
        convertDetectedLanguage: (lng: string) => (lng.toLowerCase().startsWith("pt") ? "pt-BR" : lng),
      },
      returnNull: false,
      react: { useSuspense: false },
    });

  // Mantém <html lang=\"...\"> sincronizado para acessibilidade e SEO.
  if (typeof document !== "undefined") {
    const apply = (lng: string) => {
      document.documentElement.lang = lng;
    };
    apply(i18n.resolvedLanguage || i18n.language || "pt-BR");
    i18n.on("languageChanged", apply);
  }
}

export default i18n;
