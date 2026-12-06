import { Queue, UnrecoverableError } from "bullmq";
import type { IngestionJobPayload } from "@repo/common/config";
import {
  INGESTION_JOB,
  INGESTION_QUEUE,
  ingestionJobData,
  ingestionJobOptions,
} from "@repo/common/ingestion";
import prisma, { withLockedContent } from "@repo/db/client";
import { createQdrantClient, ownedMemoryPoints } from "@repo/qdrantdb/client";
import { qdrantCollectionName, redisConnection } from "./config.js";
import { validateIngestionSource } from "./lib/ingestion.js";

const args = process.argv.slice(2);
const apply = args.length === 1 && args[0] === "--apply";
if (args.length !== 0 && !apply)
  throw new Error("Usage: recover-ingestion.js [--apply]");
if (
  apply &&
  (redisConnection.host !== "brain-cache-redis" || redisConnection.tls)
) {
  throw new Error("Recovery writes are restricted to the EC2 Redis container");
}
if (!qdrantCollectionName)
  throw new Error("QDRANT_COLLECTION_NAME is required");

const collection = qdrantCollectionName;
const qdrant = createQdrantClient(10_000);
const queue = apply
  ? new Queue<IngestionJobPayload>(INGESTION_QUEUE, {
      connection: {
        ...redisConnection,
        commandTimeout: 5000,
        maxRetriesPerRequest: 1,
      },
    })
  : undefined;

try {
  let after: string | undefined;
  let needsReview = 0;
  for (;;) {
    const candidates = await prisma.contentEmbedding.findMany({
      where: {
        status: { in: ["pending", "processing"] },
        ...(after && { id: { gt: after } }),
      },
      orderBy: { id: "asc" },
      take: 100,
      select: {
        id: true,
        contentId: true,
        content: { select: { userId: true } },
      },
    });
    if (!candidates.length) break;

    for (const {
      contentId,
      content: { userId },
    } of candidates) {
      const result = await withLockedContent(
        contentId,
        userId,
        async (tx) => {
          const memory = await tx.content.findUniqueOrThrow({
            where: { id: contentId },
            include: { ContentEmbedding: true, document: true },
          });
          const status = memory.ContentEmbedding?.status;
          if (status !== "pending" && status !== "processing")
            return "already settled";

          const data = ingestionJobData(memory);
          try {
            validateIngestionSource(data);
          } catch (error) {
            if (error instanceof UnrecoverableError)
              return "review: unverified source";
            throw error;
          }

          const options = ingestionJobOptions(contentId);
          const existing = await queue?.getJob(options.jobId);
          if (
            existing &&
            (existing.data.contentId !== contentId ||
              existing.data.userId !== userId)
          ) {
            return "review: conflicting queue job";
          }
          const state = await existing?.getState();
          if (
            state &&
            state !== "unknown" &&
            state !== "failed" &&
            state !== "completed"
          ) {
            return "already queued";
          }

          const { count } = await qdrant.count(collection, {
            filter: ownedMemoryPoints(contentId, userId),
            exact: true,
          });
          if (count) return "review: existing vectors";
          if (!queue) return "eligible";

          if (existing && (state === "failed" || state === "completed")) {
            await existing.retry(state, {
              resetAttemptsMade: true,
              resetAttemptsStarted: true,
            });
          } else {
            await queue.add(INGESTION_JOB, data, options);
          }
          return "queued";
        },
        25_000,
      );

      if (result?.startsWith("review:")) needsReview += 1;
      console.log(contentId, result ?? "no longer exists");
    }
    after = candidates.at(-1)!.id;
  }
  console.log(
    `${apply ? "Recovery" : "Dry run"} finished. Records needing review: ${needsReview}.`,
  );
} finally {
  await Promise.all([queue?.close(), prisma.$disconnect()]);
}
