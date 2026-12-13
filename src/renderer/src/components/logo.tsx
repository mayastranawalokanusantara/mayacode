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
        x="0.5"
        y="0.5"
        width="63"
        height="63"
        rx="14"
        fill="var(--logo-tile)"
        stroke="var(--logo-border)"
        strokeWidth="1"
      />
      <path
        d="M32 54L8 10H56L32 54Z"
        fill="none"
        stroke="var(--logo-ink)"
        strokeWidth="6.4"
        strokeLinejoin="miter"
        strokeLinecap="butt"
        strokeMiterlimit="10"
      />
    </svg>
  );
}
