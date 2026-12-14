export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#141a22" />
      <circle cx="32" cy="32" r="19" fill="none" stroke="#3fc8dc" strokeWidth="4" />
      <circle cx="26" cy="28" r="5" fill="#3fd6a0" />
      <circle cx="38" cy="31" r="3.5" fill="#3fc8dc" />
      <circle cx="31" cy="40" r="3" fill="#3fc8dc" />
    </svg>
  );
}

export function Brand({ tagline = true }: { tagline?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <BrandMark className="h-8 w-8 shrink-0" />
      <span className="min-w-0 leading-tight">
        <span className="block text-base font-semibold tracking-tight text-foreground">
          SignOut<span className="text-primary">Dx</span>
        </span>
        {tagline && (
          <span className="hidden truncate text-[11px] text-muted-foreground md:block">
            Diagnostic Efficiency &amp; Hematopathology Sign-Out Simulator
          </span>
        )}
      </span>
    </span>
  );
}
