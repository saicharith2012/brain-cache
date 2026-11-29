"use server";
import { requireUserId } from "lib/auth/session";
import { qdrantCollectionName } from "../config";
import { addIngestionJob } from "../lib/utils/queue";
import { client } from "@repo/qdrantdb/client";
import { ActionError, ActionSuccess } from "../types/global";
import prisma from "@repo/db/client";

export async function startIngestion(contentId: string) {
  const userId = await requireUserId();
  const memory = await prisma.content.findUnique({
    where: { id: contentId, userId },
    include: { document: { select: { filePath: true } } },
  });

  if (!memory) {
    throw new Error("Memory not found.");
  }

  await addIngestionJob({
    contentId: memory.id,
    userId: memory.userId,
    fileType: memory.type,
    filePath: memory.document?.filePath,
    title: memory.title ?? undefined,
    link: memory.link ?? undefined,
    createdAt: memory.createdAt,
  });
}

export async function deleteEmbeddings(
  memoryId: string
): Promise<ActionSuccess | ActionError> {
  try {
    const userId = await requireUserId();
    const memory = await prisma.content.findUnique({
      where: { id: memoryId, userId },
      select: { id: true },
    });
    if (!memory) {
      throw new Error("Memory not found.");
    }

    await client.delete(qdrantCollectionName!, {
      wait: true,
      filter: {
        must: [
          { key: "userId", match: { value: userId } },
          {
            key: "contentId",
            match: {
              value: memoryId,
            },
          },
        ],
      },
    });

    return {
      success: true,
      message: "vector embeddings successfully deleted.",
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "failed to delete vector embeddings.",
    };
  }
}
