interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'w-6 h-6' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#121721" />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="6.25"
        stroke="#2a3548"
        strokeWidth="1.5"
      />
      <rect x="5" y="5" width="6" height="6" rx="1.5" fill="#1f2938" />
      <rect x="13" y="5" width="6" height="6" rx="1.5" fill="#1f2938" />
      <rect x="21" y="5" width="6" height="6" rx="1.5" fill="#334155" />
      <rect x="5" y="13" width="6" height="6" rx="1.5" fill="#1f2938" />
      <rect x="13" y="13" width="6" height="6" rx="1.5" fill="#f59e0b" />
      <rect x="21" y="13" width="6" height="6" rx="1.5" fill="#1f2938" />
      <rect x="5" y="21" width="6" height="6" rx="1.5" fill="#334155" />
      <rect x="13" y="21" width="6" height="6" rx="1.5" fill="#1f2938" />
      <rect x="21" y="21" width="6" height="6" rx="1.5" fill="#1f2938" />
    </svg>
  );
}
