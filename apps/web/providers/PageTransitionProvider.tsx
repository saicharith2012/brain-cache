"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

type Visit = {
  pathname: string;
  id: number;
};

type PageTransitionContext = {
  visit: Visit;
  markFallbackVisible: (visitId: number) => void;
  getFallbackStartedAt: (visitId: number) => number | undefined;
};

const PageTransitionContext = createContext<PageTransitionContext | null>(null);

export function PageTransitionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [visit, setVisit] = useState({ pathname, id: 0 });
  const fallback = useRef<{ visitId: number; startedAt: number }>(null);

  if (visit.pathname !== pathname) {
    setVisit({ pathname, id: visit.id + 1 });
  }

  const markFallbackVisible = useCallback((visitId: number) => {
    if (fallback.current?.visitId !== visitId) {
      fallback.current = { visitId, startedAt: performance.now() };
    }
  }, []);

  const getFallbackStartedAt = useCallback((visitId: number) => {
    if (fallback.current?.visitId === visitId) {
      return fallback.current.startedAt;
    }
  }, []);

  return (
    <PageTransitionContext.Provider
      value={{ visit, markFallbackVisible, getFallbackStartedAt }}
    >
      {children}
    </PageTransitionContext.Provider>
  );
}

export function usePageTransition() {
  const context = useContext(PageTransitionContext);
  if (!context) {
    throw new Error("Page transitions require PageTransitionProvider.");
  }
  return context;
}
