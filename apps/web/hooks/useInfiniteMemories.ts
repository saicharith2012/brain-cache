import { useInfiniteQuery } from "@tanstack/react-query";
import type { ContentType } from "@repo/common/config";
import { getMemoriesPage } from "actions/content";
import { queryKeys } from "lib/queryKeys";
import { shouldRefreshIndexing } from "./indexingRefresh";

export const MEMORIES_PAGE_SIZE = 12;

export const useInfiniteMemories = (
  userId: string | undefined,
  filters: { type: ContentType | null; tag: string | null },
) => {
  return useInfiniteQuery({
    queryKey: [
      ...queryKeys.memories,
      userId,
      "pages",
      filters.type,
      filters.tag,
    ],
    enabled: !!userId,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const response = await getMemoriesPage({
        cursor: pageParam,
        limit: MEMORIES_PAGE_SIZE,
        type: filters.type,
        tag: filters.tag,
      });

      if (!response.success) {
        throw new Error(response.error);
      }

      return response;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    staleTime: 60_000,
    refetchInterval: ({ state }) =>
      state.data?.pages.some(({ memories }) => shouldRefreshIndexing(memories)) ? 5000 : false,
  });
};
