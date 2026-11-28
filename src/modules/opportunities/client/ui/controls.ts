/** Gemeinsame Control-Klassen (v2): 6px Radius, semantische Tokens, ruhige Hover. */
const base =
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors duration-150 ease-[cubic-bezier(0.2,0,0,1)] outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60";

export const btnPrimary = `${base} h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/85`;
export const btnBrand = `${base} h-10 px-4 bg-brand text-white hover:bg-brand-600`;
export const btnSecondary = `${base} h-9 px-3.5 border border-border bg-card text-foreground hover:bg-muted`;
export const btnGhost = `${base} h-8 px-2.5 text-muted-foreground hover:bg-muted hover:text-foreground`;
export const fieldBase =
  "border-border bg-card focus-within:border-foreground/30 focus-within:ring-2 focus-within:ring-ring/15 relative flex h-9 items-center rounded-md border transition-colors";
