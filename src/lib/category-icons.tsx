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

export function getCategoryIcon(icon?: string | null): LucideIcon {
  if (!icon) return Wrench;
  return ICON_MAP[icon.toLowerCase()] ?? Wrench;
}

/** Sorted list of all icon slugs supported by the picker. */
export const CATEGORY_ICON_KEYS: string[] = Object.keys(ICON_MAP).sort();
