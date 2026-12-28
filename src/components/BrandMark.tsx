interface BrandMarkProps {
  className?: string;
}

/**
 * Compil Play geometric monogram — minimal Swiss-modern square mark.
 */
export function BrandMark({ className = 'w-6 h-6' }: BrandMarkProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#13161c" />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="6.25"
        stroke="#2a303c"
        strokeWidth="1.5"
      />
      <path
        d="M21 10.5A7.5 7.5 0 1 0 21 21.5"
        stroke="#f4f5f7"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="20.5" cy="16" r="2.6" fill="#3b82f6" />
    </svg>
  );
}
