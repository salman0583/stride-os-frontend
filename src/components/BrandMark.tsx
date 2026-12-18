export function BrandMark({
  className = "size-9",
  tone = "forest",
}: {
  className?: string;
  tone?: "forest" | "ivory";
}) {
  const bg = tone === "forest" ? "#173C31" : "#245A45";
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label="STRIDE OS"
    >
      <rect width="64" height="64" rx="14" fill={bg} />
      <path d="M16 42L26 22H34L24 42H16Z" fill="#F7F6F0" />
      <path d="M29 42L39 22H47L37 42H29Z" fill="#B58B55" />
      <rect x="16" y="46" width="31" height="3.5" rx="1.75" fill="#E6EEE8" fillOpacity="0.75" />
    </svg>
  );
}

export function BrandLockup({
  compact = false,
  dark = false,
}: {
  compact?: boolean;
  dark?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <BrandMark className={compact ? "size-8 shrink-0" : "size-10 shrink-0"} />
      {!compact && (
        <div className="min-w-0 leading-none">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-display text-lg font-extrabold tracking-tight ${
                dark ? "text-white" : "text-text"
              }`}
            >
              STRIDE
            </span>
            <span className="rounded bg-bronze/20 px-1.5 py-0.5 font-display text-[11px] font-bold tracking-wider text-bronze">
              OS
            </span>
          </div>
          <p className={`mt-1 truncate text-[11px] ${dark ? "text-ink-text/80" : "text-muted"}`}>
            Retail Operations
          </p>
        </div>
      )}
    </div>
  );
}
