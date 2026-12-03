// Maps a category icon slug (stored in categories.icon, kebab-case) to a
// Lucide icon component. Centralized so /buscar, home, and admin all stay
// in sync — and so adding a new category only requires picking a slug from
// the supported set below (or extending it).
import {
  Wrench,
  Hammer,
  Zap,
  Droplet,
  PaintBucket,
  Axe,
  Leaf,
  Sparkles,
  HardHat,
  Home,
  Truck,
  Monitor,
  Wind,
  Layers,
  Square,
  SquareStack,
  Scissors,
  Car,
  Camera,
  Utensils,
  Music,
  Brush,
  Cog,
  Lightbulb,
  Package,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  wrench: Wrench,
  hammer: Hammer,
  zap: Zap,
  droplet: Droplet,
  "paint-bucket": PaintBucket,
  axe: Axe,
  leaf: Leaf,
  sparkles: Sparkles,
  "hard-hat": HardHat,
  home: Home,
  truck: Truck,
  monitor: Monitor,
  wind: Wind,
  layers: Layers,
  square: Square,
  "square-stack": SquareStack,
  scissors: Scissors,
  car: Car,
  camera: Camera,
  utensils: Utensils,
  music: Music,
  brush: Brush,
  cog: Cog,
  lightbulb: Lightbulb,
  package: Package,
};

const ICON_LABELS_PT: Record<string, string> = {
  axe: "Machado",
  brush: "Pincel",
  camera: "Câmera",
  car: "Carro",
  cog: "Engrenagem",
  droplet: "Gota (hidráulica)",
  hammer: "Martelo",
  "hard-hat": "Capacete (obra)",
  home: "Casa",
  layers: "Camadas",
  leaf: "Folha (jardinagem)",
  lightbulb: "Lâmpada (elétrica)",
  monitor: "Monitor (informática)",
  music: "Música",
  package: "Caixa (mudança/entrega)",
  "paint-bucket": "Balde de tinta",
  scissors: "Tesoura",
  sparkles: "Brilho (limpeza)",
  square: "Quadrado",
  "square-stack": "Pilha (pisos/azulejos)",
  truck: "Caminhão (frete)",
  utensils: "Talheres (cozinha)",
  wind: "Ar / Climatização",
  wrench: "Chave inglesa (geral)",
  zap: "Raio (elétrica)",
};

export function getCategoryIcon(icon?: string | null): LucideIcon {
  if (!icon) return Wrench;
  return ICON_MAP[icon.toLowerCase()] ?? Wrench;
}

export function getCategoryIconLabel(icon: string): string {
  return ICON_LABELS_PT[icon.toLowerCase()] ?? icon;
}

/** Sorted list of all icon slugs supported by the picker. */
export const CATEGORY_ICON_KEYS: string[] = Object.keys(ICON_MAP).sort((a, b) =>
  getCategoryIconLabel(a).localeCompare(getCategoryIconLabel(b), "pt-BR"),
);
