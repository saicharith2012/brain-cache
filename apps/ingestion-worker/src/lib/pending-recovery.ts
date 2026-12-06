import { Queue, UnrecoverableError } from "bullmq";
import type { IngestionJobPayload } from "@repo/common/config";
import {
  INGESTION_JOB,
  INGESTION_QUEUE,
  ingestionJobData,
  ingestionJobOptions,
} from "@repo/common/ingestion";
import prisma, { withLockedContent } from "@repo/db/client";
import {
  ownedMemoryPoints,
  type createQdrantClient,
} from "@repo/qdrantdb/client";
import { redisConnection } from "../config.js";
import { validateIngestionSource } from "./ingestion.js";

const recoveryInterval = 30_000;
const batchSize = 100;

export function startPendingRecovery(
  recoveryFrom: string | undefined,
  collection: string | undefined,
  qdrant: ReturnType<typeof createQdrantClient>,
) {
  if (!recoveryFrom) return;

  const from = new Date(recoveryFrom);
  if (
    !/T.+(?:Z|[+-]\d{2}:\d{2})$/.test(recoveryFrom) ||
    isNaN(from.getTime())
  ) {
    console.error(
      "[ingestion recovery] INGESTION_RECOVERY_FROM requires an ISO timestamp with a timezone",
    );
    return;
  }
  if (!collection) {
    console.error("[ingestion recovery] QDRANT_COLLECTION_NAME is required");
    return;
  }

  const queue = new Queue<IngestionJobPayload>(INGESTION_QUEUE, {
    connection: {
      ...redisConnection,
      connectTimeout: 5000,
      commandTimeout: 5000,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
    },
    skipMetasUpdate: true,
  });

  let redis: Awaited<typeof queue.client> | undefined;
  let redisError: string | undefined;
  queue.on("error", (error) => {
    redisError = error.name;
  });

  let afterId: string | undefined;
  let activePass: Promise<void> | undefined;
  let stopping = false;

  async function recoverBatch(collection: string) {
    if (redis?.status !== "ready") {
      console.warn("[ingestion recovery] Redis unavailable", redisError);
      return;
    }

    const staleBefore = new Date(Date.now() - recoveryInterval);
    const candidates = await prisma.contentEmbedding.findMany({
      where: {
        status: "pending",
        updatedAt: { lte: staleBefore },
        content: { createdAt: { gte: from } },
        ...(afterId && { id: { gt: afterId } }),
      },
      orderBy: { id: "asc" },
      take: batchSize,
      select: {
        id: true,
        contentId: true,
        content: { select: { userId: true } },
      },
    });

    for (const {
      id,
      contentId,
      content: { userId },
    } of candidates) {
      if (stopping) return;

      // A record that fails recovery gets another chance after the scan wraps.
      afterId = id;
      const queued = await withLockedContent(
        contentId,
        userId,
        async (tx) => {
          const memory = await tx.content.findUniqueOrThrow({
            where: { id: contentId },
            include: { ContentEmbedding: true, document: true },
          });
          const embedding = memory.ContentEmbedding;
          if (
            memory.createdAt < from ||
            embedding?.status !== "pending" ||
            embedding.updatedAt > staleBefore
          )
            return;

          const data = ingestionJobData(memory);
          try {
            validateIngestionSource(data);
          } catch (error) {
            if (error instanceof UnrecoverableError) return;
            throw error;
          }

          const options = ingestionJobOptions(contentId);
          if (await queue.getJob(options.jobId)) return;

          const { count } = await qdrant.count(collection, {
            filter: ownedMemoryPoints(contentId, userId),
            exact: true,
          });
          if (count > 0) return;

          await queue.add(INGESTION_JOB, data, options);
          return true;
        },
        25_000,
      );

      if (queued) console.info("[ingestion recovery] Queued memory", contentId);
    }

    if (candidates.length < batchSize) afterId = undefined;
  }

  const run = () => {
    if (activePass || stopping) return;
    activePass = recoverBatch(collection)
      .catch((error) =>
        console.error("[ingestion recovery] Pass failed", error.name),
      )
      .finally(() => {
        activePass = undefined;
      });
  };

  const timer = setInterval(run, recoveryInterval);
  void queue.waitUntilReady().then(
    (client) => {
      redis = client;
      run();
    },
    (error: Error) => {
      redisError = error.name;
    },
  );

  return async () => {
    stopping = true;
    clearInterval(timer);
    await activePass;
    await queue.close();
  };
}
