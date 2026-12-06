"use client";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { ContentWithTags } from "../types/global";
import Card from "./Card";

// Matches the Tailwind sm / xl / 2xl breakpoints.
const COLUMN_QUERIES = [
  ["(min-width: 1536px)", 4],
  ["(min-width: 1280px)", 3],
  ["(min-width: 640px)", 2],
] as const;

function subscribe(onChange: () => void) {
  const lists = COLUMN_QUERIES.map(([q]) => window.matchMedia(q));
  lists.forEach((l) => l.addEventListener("change", onChange));
  return () => lists.forEach((l) => l.removeEventListener("change", onChange));
}

const columnCount = () =>
  COLUMN_QUERIES.find(([q]) => window.matchMedia(q).matches)?.[1] ?? 1;

function useColumnCount() {
  return useSyncExternalStore(subscribe, columnCount, () => 1);
}

/** Rough tile height, so tiles can be placed before they render. */
function estimateHeight(m: ContentWithTags) {
  const chrome = 44 + 48;
  switch (m.type) {
    case "youtube":
      return chrome + 170 + (m.title ? 44 : 0);
    case "link":
      return chrome + 160 + 48;
    case "tweet":
      return chrome + 260;
    case "document":
      return chrome + 64;
    case "note": {
      const text = m.note?.contentData ?? "";
      const lines = text
        .split("\n")
        .reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 38)), 0);
      return chrome + (m.title ? 30 : 0) + Math.min(lines, 12) * 24;
    }
    default:
      return chrome + 120;
  }
}

/**
 * Each tile goes into the column that is currently shortest, in order, so
 * appending a page never moves tiles that are already on screen.
 */
function placeInColumns(memories: ContentWithTags[], count: number) {
  const columns: ContentWithTags[][] = Array.from({ length: count }, () => []);
  const heights = new Array<number>(count).fill(0);
  for (const m of memories) {
    let shortest = 0;
    for (let i = 1; i < count; i++)
      if (heights[i]! < heights[shortest]!) shortest = i;
    columns[shortest]!.push(m);
    heights[shortest]! += estimateHeight(m) + 16;
  }
  return columns;
}

const SKELETON_HEIGHTS = [220, 300, 180, 260, 340, 200, 280, 240];

function SkeletonTile({ height }: { height: number }) {
  return (
    <div
      aria-hidden
      style={{ height }}
      className="rounded-[14px] border border-fold bg-tissue overflow-hidden animate-pulse"
    >
      <div className="h-11 px-3.5 flex items-center gap-2">
        <span className="size-5 rounded-full bg-ink/10" />
        <span className="h-3 w-24 rounded-full bg-ink/10" />
      </div>
      <div className="mx-3.5 h-[calc(100%-88px)] rounded-[10px] bg-ink/[0.06]" />
    </div>
  );
}

export function MasonrySkeleton({ tiles = 8 }: { tiles?: number }) {
  const count = useColumnCount();
  const heights = SKELETON_HEIGHTS.slice(0, tiles);
  return (
    <div className="flex gap-4 items-start" aria-hidden>
      {Array.from({ length: count }, (_, c) => (
        <div key={c} className="flex-1 min-w-0 flex flex-col gap-4">
          {heights
            .filter((_, i) => i % count === c)
            .map((h, i) => (
              <SkeletonTile key={i} height={h} />
            ))}
        </div>
      ))}
    </div>
  );
}

export default function MemoryMasonry({
  memories,
  citedContentIds,
  selectedMemoryId,
  hasNextPage,
  isFetchingNextPage,
  nextPageError,
  fetchNextPage,
}: {
  memories: ContentWithTags[];
  citedContentIds: string[];
  selectedMemoryId: string | null;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  nextPageError: boolean;
  fetchNextPage: () => void;
}) {
  const count = useColumnCount();
  const columns = useMemo(
    () => placeInColumns(memories, count),
    [memories, count],
  );
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Load the next page shortly before the viewer reaches the end.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasNextPage || isFetchingNextPage || nextPageError) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) fetchNextPage();
      },
      { rootMargin: "800px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, nextPageError, fetchNextPage]);

  return (
    <>
      <div className="flex gap-4 items-start">
        {columns.map((column, c) => (
          <div key={c} className="flex-1 min-w-0 flex flex-col gap-4">
            <AnimatePresence initial={false}>
              {column.map((memory) => (
                <motion.div
                  key={memory.id}
                  layout="position"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{
                    opacity: 0,
                    scale: 0.97,
                    transition: { duration: 0.18 },
                  }}
                  className={`rounded-[14px] ${selectedMemoryId === memory.id ? "ring-2 ring-ring ring-offset-2 ring-offset-matter" : ""}`}
                >
                  <Card
                    id={memory.id}
                    title={memory.title || ""}
                    link={memory.link || ""}
                    type={memory.type}
                    tags={memory.contentTags}
                    note={memory.note?.contentData}
                    indexing={memory.ContentEmbedding}
                    cited={citedContentIds.includes(memory.id)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ))}
      </div>

      <div ref={sentinelRef} aria-hidden className="h-px" />

      <div aria-live="polite" className="mt-4">
        {isFetchingNextPage && (
          <>
            <span className="sr-only">Loading more memories…</span>
            <MasonrySkeleton tiles={count * 2} />
          </>
        )}
        {nextPageError && !isFetchingNextPage && (
          <div className="py-6 text-center">
            <p className="text-dim">Couldn&rsquo;t load more memories.</p>
            <button
              type="button"
              onClick={fetchNextPage}
              className="mt-3 h-10 px-4 rounded-full border border-ink/25 text-ink hover:border-ink/60 cursor-pointer"
            >
              Try again
            </button>
          </div>
        )}
        {hasNextPage && !isFetchingNextPage && !nextPageError && (
          <div className="py-4 text-center">
            <button
              type="button"
              onClick={fetchNextPage}
              className="h-10 px-4 rounded-full border border-ink/25 text-[14px] text-ink hover:border-ink/60 cursor-pointer"
            >
              Load more
            </button>
          </div>
        )}
      </div>
    </>
  );
}
