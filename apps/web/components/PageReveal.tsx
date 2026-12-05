"use client";

import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { usePageTransition } from "../providers/PageTransitionProvider";
import PageLoader from "./PageLoader";

const LOGO_HOLD_MS = 220;
const DISSOLVE_MS = 140;

type Reveal = {
  visitId: number;
  logoStartedAt: number;
  mountedAt: number;
  phase: "covering" | "leaving" | "done";
};

type PageRevealProps = {
  pathname: string;
  inCard?: boolean;
  className?: string;
  dataReady?: boolean;
  maxDataWaitMs?: number;
  children: ReactNode;
};

export default function PageReveal({
  pathname,
  inCard = false,
  className,
  dataReady = true,
  maxDataWaitMs,
  children,
}: PageRevealProps) {
  const { visit, getFallbackStartedAt } = usePageTransition();
  const waitsForData = maxDataWaitMs !== undefined;
  const active = visit.pathname === pathname && (visit.id > 0 || waitsForData);
  const [reveal, setReveal] = useState<Reveal>();
  const current = reveal?.visitId === visit.id ? reveal : undefined;
  const showLoader = active && current?.phase !== "done";
  const leaving = current?.phase === "leaving";
  const waiting = showLoader && !leaving && !dataReady;

  useLayoutEffect(() => {
    if (!active) return;

    const mountedAt = performance.now();
    setReveal({
      visitId: visit.id,
      logoStartedAt: getFallbackStartedAt(visit.id) ?? mountedAt,
      mountedAt,
      phase: "covering",
    });
  }, [active, visit.id, getFallbackStartedAt]);

  useEffect(() => {
    if (!active || !current || current.phase === "done") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const advance = () => {
      const phase = reducedMotion.matches || leaving ? "done" : "leaving";
      setReveal((reveal) =>
        reveal === current ? { ...current, phase } : reveal,
      );
    };

    const now = performance.now();
    const holdUntil =
      current.logoStartedAt + (reducedMotion.matches ? 0 : LOGO_HOLD_MS);
    const deadline = current.mountedAt + (maxDataWaitMs ?? 0);
    const releaseAt = dataReady ? holdUntil : Math.max(holdUntil, deadline);
    const delay = leaving
      ? reducedMotion.matches
        ? 0
        : DISSOLVE_MS
      : Math.max(0, releaseAt - now);
    const timer = window.setTimeout(advance, delay);

    return () => window.clearTimeout(timer);
  }, [active, current, dataReady, leaving, maxDataWaitMs]);

  return (
    <div className={inCard ? "relative" : className}>
      {waitsForData ? (
        <div inert={showLoader && !leaving}>{children}</div>
      ) : (
        children
      )}
      {showLoader && (
        <PageLoader
          inCard={inCard}
          overlay
          leaving={leaving}
          announce={waiting}
        />
      )}
    </div>
  );
}
