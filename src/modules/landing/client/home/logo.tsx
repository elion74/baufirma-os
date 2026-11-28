/**
 * Foresight-Zeichen: eine Horizontlinie, auf der rechts ein Baukörper steht –
 * das nächste Projekt, das am Horizont auftaucht.
 */
export function ForesightMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="6" className="fill-anthracite" />
      <rect x="5" y="15" width="14" height="1.5" rx="0.75" fill="#fafaf9" />
      <rect x="12.5" y="6" width="5" height="9" rx="1" className="fill-brand" />
    </svg>
  );
}

export function ForesightLogo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <ForesightMark className="size-6" />
      <span className="text-[17px] font-semibold tracking-[-0.01em] text-foreground">Foresight</span>
    </span>
  );
}
