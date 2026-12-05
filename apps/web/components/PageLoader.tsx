import LogoMark from "./LogoMark";

export default function PageLoader({ inCard = false }: { inCard?: boolean }) {
  return (
    <div
      className={
        inCard
          ? "grid min-h-64 place-items-center"
          : "grid min-h-dvh place-items-center bg-matter px-4 py-8"
      }
    >
      <div
        role="status"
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
