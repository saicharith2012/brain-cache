"use server";

import { ingestionJobData } from "@repo/common/ingestion";
import { withLockedContent } from "@repo/db/client";
import { requireUserId } from "lib/auth/session";
import { addIngestionJob } from "../lib/utils/queue";

async function submitIngestion(contentId: string) {
  const userId = await requireUserId();
  const result = await withLockedContent(
    contentId,
    userId,
    async (tx) => {
      const memory = await tx.content.findUniqueOrThrow({
        where: { id: contentId },
        include: { ContentEmbedding: true, document: true },
      });
      if (memory.ContentEmbedding?.status === "ready") return "ready";

      const submitted = await addIngestionJob(ingestionJobData(memory));
      if (submitted === "queued") {
        await tx.contentEmbedding.upsert({
          where: { contentId },
          create: { contentId, status: "pending" },
          update: { status: "pending", errorMessage: null },
        });
      }
      return submitted;
    },
    20_000,
  );

  if (!result) throw new Error("Memory not found");
  return result;
}

export async function startIngestion(contentId: string) {
  return submitIngestion(contentId);
}

export async function retryIngestion(contentId: string) {
  try {
    const result = await submitIngestion(contentId);
    const message = {
      ready: "This memory is already indexed.",
      queued: "Indexing has been queued.",
      "in-progress": "Indexing is already in progress.",
    }[result];
    return { success: true as const, message };
  } catch (error) {
    console.error("[ingestion] Could not submit retry", {
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return {
      success: false as const,
      error: "Couldn't start indexing. Try again later.",
    };
  }
}
