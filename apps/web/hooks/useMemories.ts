import { useQuery } from "@tanstack/react-query";
import { getAllMemories } from "actions/content";
import { queryKeys } from "lib/queryKeys";
import { shouldRefreshIndexing } from "./indexingRefresh";

export const useMemories = (userId: string) => {
  return useQuery({
    queryKey: [...queryKeys.memories, userId],
    enabled: !!userId,
    queryFn: async () => {
      const response = await getAllMemories();

      if (!response.success) {
        throw new Error(response.error);
      }

      return response.memories;
    },
    staleTime: 60_000,
    refetchInterval: ({ state }) => shouldRefreshIndexing(state.data ?? []) ? 5000 : false,
  });
};
