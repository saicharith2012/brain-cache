import { UnrecoverableError } from "bullmq";
import { v5 as uuid } from "uuid";
import { ContentType, type IngestionJobPayload } from "@repo/common/config";
import { isOwnedUploadKey } from "@repo/common/ingestion";

export function validateIngestionSource(source: IngestionJobPayload) {
  if (source.fileType === ContentType.document) {
    if (!isOwnedUploadKey(source.filePath, source.userId)) {
      throw new UnrecoverableError(
        "The document's upload key could not be verified",
      );
    }
    return;
  }
  if (source.fileType === ContentType.note) return;

  const videoId =
    source.fileType === ContentType.youtube &&
    /^[\w-]{11}$/.test(source.link ?? "");
  if (videoId) return;

  try {
    const url = new URL(source.link ?? "");
    if (url.protocol === "https:" || url.protocol === "http:") return;
  } catch {
    // The same error covers missing and malformed URLs.
  }
  throw new UnrecoverableError("The memory has no valid source URL");
}

export function ingestionPoints(
  source: IngestionJobPayload,
  texts: string[],
  vectors: number[][],
) {
  const namespace = "5cd0b8c2-63d4-4ce0-8562-08a9e2b2789b";
  if (
    !texts.length ||
    vectors.length !== texts.length ||
    vectors.some((vector) => !vector?.length)
  ) {
    throw new Error(
      "The embedding service returned an incomplete set of vectors",
    );
  }

  return texts.map((text, index) => ({
    id: uuid(
      JSON.stringify([source.userId, source.contentId, index]),
      namespace,
    ),
    vector: vectors[index]!,
    payload: {
      type: source.fileType,
      userId: source.userId,
      chunkText: text,
      contentId: source.contentId,
      title: source.title ?? "",
    },
  }));
}
