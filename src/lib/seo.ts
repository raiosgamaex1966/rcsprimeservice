// SEO helper — gera meta tags consistentes (HTML base, Open Graph, Twitter
// Cards) seguindo as boas práticas exigidas:
//   • <title> ≤ 60 chars com palavra-chave no início.
//   • <meta description> ≤ 160 chars.
//   • Canonical absoluto por rota.
//   • OG completo (locale, site_name, image w/h/alt, type).
//   • Twitter `summary_large_image` com handle.
//   • Hreflang `pt-BR` + `x-default`.
//   • Suporte a JSON-LD por rota (BreadcrumbList, Person, etc.).

export const SITE_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_SITE_URL) ||
  "https://rcsprimeservice.vercel.app";
export const SITE_NAME = "RCS Prime Service";
export const TWITTER_HANDLE = "@rcsprimepro";
export const DEFAULT_LOCALE = "pt_BR";
export const THEME_COLOR = "#4A7C66";
export const OG_IMAGE = `${SITE_URL}/og-image.jpg`;
export const OG_IMAGE_WIDTH = "1200";
export const OG_IMAGE_HEIGHT = "630";
export const OG_IMAGE_TYPE = "image/jpeg";

export type SeoInput = {
  title: string;
  description: string;
  path?: string;
  image?: string;
  imageAlt?: string;
  imageType?: string;
  type?: "website" | "article" | "profile";
  noindex?: boolean;
  /** Habilita preview cheio do Google (sem corte de description). */
  fullSnippet?: boolean;
};

type MetaTag =
  { title: string } | { name: string; content: string } | { property: string; content: string };

type LinkTag = { rel: string; href: string; hrefLang?: string; type?: string };

/** Garante que strings críticas não estourem o limite recomendado. */
function clamp(text: string, max: number): string {
  if (text.length <= max) return text;
  // Corta na última palavra completa antes do limite, evita "Marido de Alu...".
  const slice = text.slice(0, max - 1);
  const lastSpace = slice.lastIndexOf(" ");
  return `${(lastSpace > 40 ? slice.slice(0, lastSpace) : slice).trimEnd()}…`;
}

export function buildSeo(input: SeoInput): { meta: MetaTag[]; links: LinkTag[] } {
  const path = input.path ?? "/";
  const url = `${SITE_URL}${path}`;
  const image = input.image ?? OG_IMAGE;
  const imageType = input.imageType ?? (image.endsWith(".png") ? "image/png" : OG_IMAGE_TYPE);
  const imageAlt = input.imageAlt ?? input.title;
  const type = input.type ?? "website";

  // Title ≤ 60 chars, description ≤ 160 chars (regras Google/Open Graph).
  const title = clamp(input.title, 60);
  const description = clamp(input.description, 160);

  const robots = input.noindex
    ? "noindex, nofollow"
    : input.fullSnippet
      ? "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1"
      : "index, follow, max-image-preview:large";

  const meta: MetaTag[] = [
    { title },
    { name: "description", content: description },
    { name: "robots", content: robots },
    { name: "googlebot", content: robots },
    { name: "theme-color", content: THEME_COLOR },
    { name: "format-detection", content: "telephone=no" },
    { name: "apple-mobile-web-app-title", content: SITE_NAME },
    { name: "application-name", content: SITE_NAME },
    // Open Graph
    { property: "og:type", content: type },
    { property: "og:locale", content: DEFAULT_LOCALE },
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:image", content: image },
    { property: "og:image:type", content: imageType },
    { property: "og:image:width", content: OG_IMAGE_WIDTH },
    { property: "og:image:height", content: OG_IMAGE_HEIGHT },
    { property: "og:image:alt", content: imageAlt },
    { property: "og:image:secure_url", content: image },
    // Twitter Cards
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:site", content: TWITTER_HANDLE },
    { name: "twitter:creator", content: TWITTER_HANDLE },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: imageAlt },
    { name: "twitter:url", content: url },
  ];

  const links: LinkTag[] = [
    { rel: "canonical", href: url },
    { rel: "alternate", hrefLang: "pt-BR", href: url },
    { rel: "alternate", hrefLang: "x-default", href: url },
    { rel: "manifest", href: "/manifest.json" },
    { rel: "icon", type: "image/svg+xml", href: "/icon.svg" },
    { rel: "apple-touch-icon", href: "/icon.svg" },
  ];

  return { meta, links };
}

/** JSON-LD do site (Organization + WebSite com SearchAction). */
export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/og-image.jpg`,
  sameAs: [],
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "customer support",
      areaServed: "BR",
      availableLanguage: ["Portuguese"],
    },
  ],
};

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: "pt-BR",
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_URL}/buscar?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

/** Mantido para retrocompatibilidade de imports existentes. */
export const softwareApplicationJsonLd = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: SITE_NAME,
  description:
    "Encontre profissionais de confiança na sua região com RCS Prime Service: pedreiros, eletricistas, encanadores, pintores e muito mais.",
  url: SITE_URL,
  areaServed: "BR",
  priceRange: "$$",
};

/** Helper para gerar BreadcrumbList JSON-LD. */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${SITE_URL}${it.path}`,
    })),
  };
}
