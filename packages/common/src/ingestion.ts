import type { ContentType, IngestionJobPayload } from "./types.js";

export const INGESTION_QUEUE = "ingestion-queue";
export const INGESTION_JOB = "ingestMemory";

export function ingestionJobOptions(contentId: string) {
  return {
    jobId: `ingest-${contentId}`,
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: { age: 86400, count: 500 },
    removeOnFail: { age: 604800, count: 1000 },
  };
}

export function isOwnedUploadKey(key: unknown, userId: string) {
  const prefix = uploadPrefix(userId);
  return (
    typeof key === "string" &&
    key.startsWith(prefix) &&
    /^[A-Za-z0-9_-]{21}$/.test(key.slice(prefix.length))
  );
}

export function uploadPrefix(userId: string) {
  return `uploads/${userId}/`;
}

export function ingestionJobData(memory: {
  id: string;
  userId: string;
  type: ContentType;
  createdAt: Date;
  title: string | null;
  link: string | null;
  document: { filePath: string } | null;
}): IngestionJobPayload {
  return {
    contentId: memory.id,
    userId: memory.userId,
    fileType: memory.type,
    createdAt: memory.createdAt,
    title: memory.title ?? undefined,
    link: memory.link ?? undefined,
    filePath: memory.document?.filePath,
  };
}
