import { cn } from "@/shared/lib/utils";

/**
 * Das einzige Foresight-Logo. Bildmarke: aufgehende Sonne über dem Horizont.
 * Server-tauglich (kein Client-JS). Gleiche Geometrie wie `public/brand/*.svg` und `app/icon.svg`.
 *
 * tone
 *  - "brand"  – Verkehrsblau #1f5fbf, für helle Flächen (App, Landing)
 *  - "onDark" – Akzent auf dunklen Flächen #5b8def, für Anthrazit (Beamer)
 */
export type LogoTone = "brand" | "onDark";

const TONE: Record<LogoTone, string> = {
  brand: "fill-brand",
  onDark: "fill-brand-300",
};

export function ForesightMark({ className, tone = "brand" }: { className?: string; tone?: LogoTone }) {
  return (
    <svg viewBox="0 0 20 20" className={cn("size-6 shrink-0", className)} aria-hidden="true" focusable="false">
      <rect width="20" height="20" rx="5" className={TONE[tone]} />
      <path d="M5.5 12.5a4.5 4.5 0 0 1 9 0Z" fill="#fff" />
      <rect x="4" y="14" width="12" height="1.5" rx=".75" fill="#fff" />
    </svg>
  );
}

/** Feste Größen: Mobil 22 px, Seitenleiste 24 px, Landing 28 px, Beamer 40 px (Bildmarke). */
const SIZE = {
  mobile: { mark: "size-[22px]", text: "text-[0.9375rem]", gap: "gap-2" },
  sidebar: { mark: "size-6", text: "text-base", gap: "gap-2.5" },
  landing: { mark: "size-7", text: "text-[18px]", gap: "gap-2.5" },
  beamer: { mark: "size-10", text: "text-[40px]", gap: "gap-3.5" },
} as const;

export type LogoSize = keyof typeof SIZE;

/** Bildmarke + Wortmarke „Foresight“ (Inter 600). Textfarbe wird geerbt. */
export function ForesightLogo({
  size = "sidebar",
  tone = "brand",
  className,
  wordmarkClassName,
}: {
  size?: LogoSize;
  tone?: LogoTone;
  className?: string;
  wordmarkClassName?: string;
}) {
  const s = SIZE[size];
  return (
    <span className={cn("inline-flex items-center", s.gap, className)}>
      <ForesightMark className={s.mark} tone={tone} />
      <span className={cn("leading-none font-semibold tracking-[-0.01em] whitespace-nowrap", s.text, wordmarkClassName)}>
        Foresight
      </span>
    </span>
  );
}
