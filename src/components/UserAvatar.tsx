import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type Props = {
  name?: string | null;
  email?: string | null;
  url?: string | null;
  className?: string;
  // Tailwind size classes (e.g. "h-8 w-8"). Passed via className override.
};

// Initials helper: take up to two letters from the name, falling back to the
// first letter of the email, then "?". Always uppercase, trimmed.
export function getInitials(name?: string | null, email?: string | null): string {
  const source = (name ?? "").trim();
  if (source.length > 0) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  const e = (email ?? "").trim();
  if (e.length > 0) return e[0].toUpperCase();
  return "?";
}

export function UserAvatar({ name, email, url, className }: Props) {
  const initials = getInitials(name, email);
  const displayName = (name ?? email ?? "Usuário") as string;

  return (
    <Avatar className={cn("h-9 w-9", className)}>
      {url ? (
        <AvatarImage src={url} alt={displayName} className="object-cover" />
      ) : null}
      <AvatarFallback
        className="text-primary-foreground text-xs font-semibold"
        style={{ background: "var(--gradient-brand)" }}
      >
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}
