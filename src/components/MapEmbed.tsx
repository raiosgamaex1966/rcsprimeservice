/**
 * Renderiza um mapa do Google Maps a partir do código de incorporação
 * (iframe completo) ou apenas da URL `src`. Aceita também links curtos
 * (maps.app.goo.gl) que são exibidos como link clicável, já que o Google
 * só permite incorporar URLs do tipo /maps/embed.
 */
type Props = {
  value: string | null | undefined;
  title?: string;
  className?: string;
};

const ALLOWED_HOSTS = new Set([
  "www.google.com",
  "google.com",
  "maps.app.goo.gl",
  "goo.gl",
]);

export function extractMapSrc(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const m = trimmed.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  const candidate = m ? m[1] : trimmed;
  try {
    const u = new URL(candidate);
    if (u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase();
    if (!ALLOWED_HOSTS.has(host) && !host.endsWith(".google.com")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function MapEmbed({ value, title = "Localização no Google Maps", className }: Props) {
  const src = extractMapSrc(value);
  if (!src) return null;

  // Apenas URLs de embed podem ser carregadas em iframe; demais viram link.
  const isEmbed = /\/maps\/embed/i.test(src);

  if (!isEmbed) {
    return (
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center text-sm text-primary underline-offset-2 hover:underline ${className ?? ""}`}
      >
        Abrir no Google Maps
      </a>
    );
  }

  return (
    <iframe
      src={src}
      title={title}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
      className={`h-72 w-full border-0 ${className ?? ""}`}
    />
  );
}
