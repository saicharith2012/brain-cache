"use client";

import { useLayoutEffect } from "react";
import { usePageTransition } from "../providers/PageTransitionProvider";
import PageLoader from "./PageLoader";

export default function RouteLoading({ inCard }: { inCard?: boolean }) {
  const { visit, markFallbackVisible } = usePageTransition();

  useLayoutEffect(() => {
    markFallbackVisible(visit.id);
  }, [visit.id, markFallbackVisible]);

  return <PageLoader inCard={inCard} />;
}
