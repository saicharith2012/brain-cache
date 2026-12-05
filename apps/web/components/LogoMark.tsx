type LogoMarkProps = {
  size?: number;
  pulse?: boolean;
};

/** Three memories joined by filaments into a "b"; the recalled one glows. */
export default function LogoMark({ size = 28, pulse = false }: LogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden
      className="shrink-0"
    >
      <path
        d="M9 7v17M9 24c5 2.6 13.6 1.2 14-6.4.3-5.6-8.2-7.6-14-3.4"
        stroke="var(--ink)"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity=".55"
      />
      <circle cx="9" cy="7" r="3.4" fill="var(--ink)" />
      <circle cx="9" cy="24" r="3.4" fill="var(--ink)" />
      <circle
        cx="23"
        cy="17.6"
        r="6.5"
        fill="var(--recall)"
        opacity=".22"
        className={pulse ? "logo-mark-pulse" : undefined}
      />
      <circle cx="23" cy="17.6" r="4.2" fill="var(--recall)" />
    </svg>
  );
}
