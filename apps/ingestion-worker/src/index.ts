import { Worker, Job } from "bullmq";
import {
  embeddingModel,
  googleGenaiApiKey,
  qdrantCollectionName,
  redisHostname,
  redisPassword,
  redisPort,
  redisTls,
  redisUsername,
} from "./config.js";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { TaskType } from "@google/generative-ai";
import { client } from "@repo/qdrantdb/client";
import prisma from "@repo/db/client";
import { v4 as uuid } from "uuid";
import { pdfIngest } from "./lib/handlers/pdfIngest.js";
import { noteIngest } from "./lib/handlers/noteIngest.js";
import { videoIngest } from "./lib/handlers/videoIngest.js";
import { ContentType, IngestionJobPayload } from "@repo/common/config";
import { tweetIngest } from "./lib/handlers/tweetIngest.js";
import { linkIngest } from "./lib/handlers/linkIngest.js";

const ingestionWorker = new Worker(
  "ingestion-queue",
  async (job: Job<IngestionJobPayload>) => {
    console.log(
      `Processing job ${job.id} for memory ${JSON.stringify(job.data.contentId)}`,
    );

    let textsForEmbeddings;

    if (job.data.fileType === ContentType.document) {
      textsForEmbeddings = await pdfIngest(job.data.filePath!);
    } else if (job.data.fileType === ContentType.note) {
      textsForEmbeddings = await noteIngest(job.data.contentId);
    } else if (job.data.fileType === ContentType.youtube) {
      textsForEmbeddings = await videoIngest(job.data.link!);
    } else if (job.data.fileType === ContentType.tweet) {
      textsForEmbeddings = await tweetIngest(job.data.link!);
    } else if (job.data.fileType === ContentType.link) {
      textsForEmbeddings = await linkIngest(job.data.link!);
    } else {
      throw new Error("Invalid file type.");
    }

    // creating vector embeddings
    const embeddings = new GoogleGenerativeAIEmbeddings({
      model: embeddingModel,
      taskType: TaskType.RETRIEVAL_DOCUMENT,
      apiKey: googleGenaiApiKey,
    });

    const vectors = await embeddings.embedDocuments(textsForEmbeddings);
    if (vectors.length !== textsForEmbeddings.length) {
      throw new Error("Embedding response count did not match the chunk count");
    }

    const points = textsForEmbeddings.flatMap((text, index) => {
      const vector = vectors[index];
      if (!vector?.length) return [];

      return [
        {
          id: uuid(),
          vector,
          payload: {
            type: job.data.fileType,
            userId: job.data.userId,
            chunkText: text,
            contentId: job.data.contentId,
            title: job.data.title || "",
          },
        },
      ];
    });

    if (points.length === 0) {
      throw new Error("Gemini returned no usable embeddings for this memory");
    }

    const skippedChunks = textsForEmbeddings.length - points.length;
    if (skippedChunks > 0) {
      console.warn("[ingestion] Skipping chunks with empty embeddings", {
        jobId: job.id,
        skippedChunks,
      });
    }

    // storing in qdrant vector store
    if (!(await client.collectionExists(qdrantCollectionName!)).exists) {
      throw new Error(
        `Collection ${qdrantCollectionName} does not exist on the vector store`,
      );
    }

    console.log("Inserting into qdrant db...");

    try {
      await client.upsert(qdrantCollectionName!, {
        wait: true,
        points,
      });
    } catch (error) {
      console.error("[ingestion] Qdrant upsert failed", {
        status:
          error instanceof Error &&
          "status" in error &&
          typeof error.status === "number"
            ? error.status
            : undefined,
        pointCount: points.length,
        vectorCount: vectors.length,
        vectorSizes: [...new Set(vectors.map((vector) => vector.length))],
      });
      throw error;
    }

    console.log("Successfully stored the vectors inside qdb");

    // updating the embedding status on database
    await prisma.contentEmbedding.update({
      where: {
        contentId: job.data.contentId,
      },
      data: {
        status: "ready",
        model: embeddingModel,
        chunksCount: points.length,
      },
    });

    console.log("Successfully updated the ingestion status on db");
  },
  {
    connection: {
      username: redisUsername || undefined,
      password: redisPassword || undefined,
      host: redisHostname,
      port: redisPort,
      tls: redisTls ? {} : undefined,
    },
  },
);

ingestionWorker.on("completed", (job) => {
  console.log(`Job ${job.id} has finished.`);
});

ingestionWorker.on("failed", async (job, err) => {
  console.log(`Job ${job?.id} has failed with error: ${err}`);
  // update ingestion status on db upon failure
  await prisma.contentEmbedding.update({
    where: {
      contentId: job?.data.contentId,
    },
    data: {
      status: "failed",
      errorMessage: err.message,
    },
  });
});

console.log("Ingestion worker has started, listening for jobs...");
