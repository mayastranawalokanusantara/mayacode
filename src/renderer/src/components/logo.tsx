type LogoProps = {
  size?: number;
  className?: string;
};

export function Logo({ size = 20, className }: LogoProps): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="14"
        fill="var(--logo-tile)"
        stroke="var(--logo-border)"
        strokeWidth="1"
      />
      <path
        d="M32 46.5L15.5 21.5H48.5L32 46.5Z"
        fill="var(--logo-ink)"
        stroke="var(--logo-ink)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
