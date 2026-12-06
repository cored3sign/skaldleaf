export function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9" fill="#7fc28e" />
      <path d="M6 10.5l2.6 2.6L14 7.5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FlagIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 14 14" width={size} height={size} aria-hidden="true">
      <path d="M3 13V1.5" stroke="var(--route)" strokeWidth="1.6" />
      <path d="M3.5 2h8l-2 3 2 3h-8z" fill="var(--route)" />
    </svg>
  );
}

export function ChainIcon({ className = "chain" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 30 22" aria-hidden="true">
      <g className="half l"><rect x="2" y="6" width="14" height="10" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /></g>
      <g className="half r"><rect x="14" y="6" width="14" height="10" rx="5" fill="none" stroke="currentColor" strokeWidth="2" /></g>
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 4" />
      <path d="M22 14v16M14 22h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
