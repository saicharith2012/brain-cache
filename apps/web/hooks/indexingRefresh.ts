import type { ContentWithTags } from "../types/global";

export function shouldRefreshIndexing(memories: ContentWithTags[]) {
  const cutoff = Date.now() - 120_000;
  return memories.some(({ ContentEmbedding }) => {
    return (
      ContentEmbedding &&
      (ContentEmbedding.status === "pending" ||
        ContentEmbedding.status === "processing") &&
      new Date(ContentEmbedding.updatedAt).getTime() > cutoff
    );
  });
}
