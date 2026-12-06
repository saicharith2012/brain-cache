import { Worker, UnrecoverableError } from "bullmq";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { TaskType } from "@google/generative-ai";
import { ContentType, type IngestionJobPayload } from "@repo/common/config";
import { INGESTION_QUEUE, ingestionJobData } from "@repo/common/ingestion";
import prisma, { withLockedContent } from "@repo/db/client";
import { createQdrantClient, ownedMemoryPoints } from "@repo/qdrantdb/client";
import {
  embeddingModel,
  googleGenaiApiKey,
  ingestionRecoveryFrom,
  qdrantCollectionName,
  redisConnection,
} from "./config.js";
import { ingestionPoints, validateIngestionSource } from "./lib/ingestion.js";
import { linkIngest } from "./lib/handlers/linkIngest.js";
import { noteIngest } from "./lib/handlers/noteIngest.js";
import { pdfIngest } from "./lib/handlers/pdfIngest.js";
import { tweetIngest } from "./lib/handlers/tweetIngest.js";
import { videoIngest } from "./lib/handlers/videoIngest.js";
import { startPendingRecovery } from "./lib/pending-recovery.js";

const qdrant = createQdrantClient(10_000);

async function extract(job: IngestionJobPayload) {
  validateIngestionSource(job);

  switch (job.fileType) {
    case ContentType.document:
      return pdfIngest(job.filePath!);
    case ContentType.note:
      return noteIngest(job.contentId);
    case ContentType.youtube:
      return videoIngest(job.link!);
    case ContentType.tweet:
      return tweetIngest(job.link!);
    case ContentType.link:
      return linkIngest(job.link!);
    default:
      throw new UnrecoverableError("Unsupported memory type");
  }
}

function providerStatus(error: unknown) {
  if (typeof error !== "object" || error === null) return;
  const result = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
    $metadata?: { httpStatusCode?: number };
  };
  return (
    result.status ??
    result.statusCode ??
    result.response?.status ??
    result.$metadata?.httpStatusCode
  );
}

const worker = new Worker<IngestionJobPayload>(
  INGESTION_QUEUE,
  async (job) => {
    const { contentId, userId } = job.data;
    if (!contentId || !userId)
      throw new UnrecoverableError("Invalid ingestion job");

    const source = await withLockedContent(contentId, userId, async (tx) => {
      const memory = await tx.content.findUniqueOrThrow({
        where: { id: contentId },
        include: { ContentEmbedding: true, document: true },
      });
      if (memory.ContentEmbedding?.status === "ready") return;

      await tx.contentEmbedding.upsert({
        where: { contentId },
        create: { contentId, status: "processing" },
        update: { status: "processing", errorMessage: null },
      });
      return ingestionJobData(memory);
    });
    if (!source) return;

    try {
      const texts = (await extract(source)).filter((text) => text.trim());
      if (!texts.length) {
        throw new UnrecoverableError("This memory has no indexable text");
      }
      const collection = qdrantCollectionName;
      if (!googleGenaiApiKey || !embeddingModel || !collection) {
        throw new UnrecoverableError(
          "The indexing service is missing configuration",
        );
      }

      const embeddings = new GoogleGenerativeAIEmbeddings({
        model: embeddingModel,
        taskType: TaskType.RETRIEVAL_DOCUMENT,
        apiKey: googleGenaiApiKey,
        maxRetries: 0,
      });
      const points = ingestionPoints(
        source,
        texts,
        await embeddings.embedDocuments(texts),
      );

      await withLockedContent(
        contentId,
        userId,
        async (tx) => {
          const current = await tx.contentEmbedding.findUnique({
            where: { contentId },
          });
          if (!current || current.status === "ready") return;

          await qdrant.upsert(collection, {
            wait: true,
            ordering: "strong",
            points,
          });
          await qdrant.delete(collection, {
            wait: true,
            ordering: "strong",
            filter: {
              ...ownedMemoryPoints(contentId, userId),
              must_not: [{ has_id: points.map(({ id }) => id) }],
            },
          });

          await tx.contentEmbedding.update({
            where: { contentId },
            data: {
              status: "ready",
              model: embeddingModel,
              chunksCount: points.length,
              lastIndexAt: new Date(),
              errorMessage: null,
            },
          });
        },
        25_000,
      );
    } catch (error) {
      if (error instanceof UnrecoverableError) throw error;

      const status = providerStatus(error);
      if (status === 401 || status === 403) {
        throw new UnrecoverableError(
          "The indexing service could not access this source",
        );
      }
      if (
        status === 400 ||
        status === 404 ||
        status === 410 ||
        status === 422
      ) {
        throw new UnrecoverableError(
          "An indexing service rejected the request",
        );
      }

      console.error("[ingestion] Attempt failed", {
        jobId: job.id,
        attempt: job.attemptsMade + 1,
        status,
        errorType: error instanceof Error ? error.name : typeof error,
      });
      throw new Error(
        "Indexing was interrupted. Try indexing this memory again.",
      );
    }
  },
  { connection: redisConnection },
);

worker.on("error", (error) =>
  console.error("[ingestion] Worker error", error.name),
);

const failureWrites = new Set<Promise<void>>();
worker.on("failed", async (job, error) => {
  if (!job?.data.contentId || !job.data.userId) return;
  const { contentId, userId } = job.data;

  const write = withLockedContent(contentId, userId, async (tx) => {
    if (!(await job.isFailed())) return;

    await tx.contentEmbedding.updateMany({
      where: { contentId, status: { not: "ready" } },
      data: {
        status: "failed",
        errorMessage:
          error instanceof UnrecoverableError
            ? error.message
            : "Indexing was interrupted. Try indexing this memory again.",
      },
    });
  });

  failureWrites.add(write);
  try {
    await write;
  } catch (statusError) {
    console.error("[ingestion] Could not record failure", {
      jobId: job.id,
      errorType:
        statusError instanceof Error ? statusError.name : typeof statusError,
    });
  } finally {
    failureWrites.delete(write);
  }
});

const stopRecovery = startPendingRecovery(
  ingestionRecoveryFrom,
  qdrantCollectionName,
  qdrant,
);

if (stopRecovery) {
  const reportShutdownFailure = (error: unknown) => {
    console.error(
      "[ingestion] Shutdown failed",
      error instanceof Error ? error.name : typeof error,
    );
    process.exitCode = 1;
  };

  const shutdown = async () => {
    process.off("SIGINT", shutdown);
    process.off("SIGTERM", shutdown);

    await Promise.all([
      stopRecovery().catch(reportShutdownFailure),
      worker.close().catch(reportShutdownFailure),
    ]);
    await Promise.allSettled(failureWrites);
    await prisma.$disconnect().catch(reportShutdownFailure);
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

console.log("Ingestion worker has started, listening for jobs...");
