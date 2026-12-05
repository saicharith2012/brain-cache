import LogoMark from "./LogoMark";

type PageLoaderProps = {
  inCard?: boolean;
  overlay?: boolean;
  leaving?: boolean;
  announce?: boolean;
};

export default function PageLoader({
  inCard = false,
  overlay = false,
  leaving = false,
  announce = true,
}: PageLoaderProps) {
  const surface = inCard ? "bg-tissue" : "bg-matter";
  const placement = overlay
    ? inCard
      ? "absolute inset-0 z-10"
      : "fixed inset-0 z-[60] px-4 py-8"
    : inCard
      ? "min-h-64"
      : "min-h-dvh px-4 py-8";

  return (
    <div
      className={`grid place-items-center ${surface} ${placement}`}
      data-page-cover={overlay || undefined}
      data-leaving={leaving || undefined}
      aria-hidden={announce ? undefined : true}
    >
      <div
        role={announce ? "status" : undefined}
        className="page-loader flex flex-col items-center gap-4 text-center"
      >
        <span
          aria-hidden
          className="grid size-20 place-items-center rounded-[24px] border border-fold bg-tissue shadow-sm"
        >
          <LogoMark size={48} pulse />
        </span>
        <span className="text-sm font-medium text-dim">Loading page…</span>
      </div>
    </div>
  );
}
