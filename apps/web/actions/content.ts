"use server";
import { requireUserId } from "lib/auth/session";
import {
  docMetadataSchema,
  DocMetadataSchema,
  noteSchema,
  NoteSchema,
  VideoTweetLinkData,
  videoTweetLinkSchema,
} from "@repo/common/config";
import { ContentType } from "@repo/common/config";
import prisma, { withLockedContent } from "@repo/db/client";
import { createQdrantClient, ownedMemoryPoints } from "@repo/qdrantdb/client";
import { z } from "zod";
import {
  ActionError,
  AddDocumentMemoryResponse,
  AddNoteMemoryResponse,
  AddVideoTweetLinkMemoryResponse,
  DeleteMemoryResponse,
  GetAllMemoriesResponse,
  GetAllTagsResponse,
  GetMemoriesPageResponse,
} from "../types/global";
import getTagColor from "../lib/utils/getTagColor";
import { deleteDocumentFromS3 } from "./generatePresignedUrls";
import { isOwnedUploadKey } from "lib/uploads";
import { qdrantCollectionName } from "config";

const qdrant = createQdrantClient(10_000);
const indexingStatus = { select: { status: true, updatedAt: true } } as const;

export async function addVideoTweetLinkMemory(
  data: VideoTweetLinkData,
): Promise<AddVideoTweetLinkMemoryResponse> {
  try {
    const userId = await requireUserId();
    const parsedData = videoTweetLinkSchema.safeParse(data);

    if (!parsedData.success) {
      throw new Error(parsedData.error.issues[0]?.message);
    }

    const { link, type, title, tags } = parsedData.data;

    const finalTags = await tagCreation(tags, userId);

    // create the content along with entries in the ContentTag table
    const memory = await prisma.content.create({
      data: {
        title,
        link,
        type,
        userId,
        contentTags: {
          createMany: {
            data: finalTags.map((tag) => ({ tagId: tag.id })),
          },
        },
        ContentEmbedding: {
          create: {
            status: "pending",
          },
        },
      },
    });

    if (!memory) {
      throw new Error("Error while creating a new document.");
    }

    // return response
    return { success: true, message: "Document successfully added.", memory };
  } catch (error) {
    return {
      success: false,
      error: `${error instanceof Error ? error.message : "Error while creating a new document"}`,
    };
  }
}

export async function addNoteMemory(
  data: NoteSchema,
): Promise<AddNoteMemoryResponse> {
  try {
    const userId = await requireUserId();
    const parsedData = noteSchema.safeParse(data);

    if (!parsedData.success) {
      throw new Error(parsedData.error.issues[0]?.message);
    }

    const { content, type, tags } = parsedData.data;

    const finalTags = await tagCreation(tags, userId);

    const memory = await prisma.content.create({
      data: {
        type,
        userId,
        contentTags: {
          createMany: {
            data: finalTags.map((tag) => ({ tagId: tag.id })),
          },
        },
        note: {
          create: {
            contentData: content,
          },
        },
        ContentEmbedding: {
          create: {
            status: "pending",
          },
        },
      },
    });

    if (!memory) {
      throw new Error("Error while creating a new note.");
    }

    return {
      success: true,
      message: "Document successfully added.",
      memory,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error while creating new note.",
    };
  }
}

export async function addDocumentMemory(
  data: DocMetadataSchema,
  key: string,
): Promise<AddDocumentMemoryResponse> {
  try {
    const userId = await requireUserId();
    if (!isOwnedUploadKey(key, userId)) {
      throw new Error("Invalid upload key.");
    }

    const parsedData = docMetadataSchema.safeParse(data);

    if (!parsedData.success) {
      throw new Error(parsedData.error.issues[0]?.message);
    }

    const { type, fileType, title, tags } = parsedData.data;

    const finalTags = await tagCreation(tags, userId);

    const memory = await prisma.content.create({
      data: {
        type,
        title,
        userId,
        contentTags: {
          createMany: {
            data: finalTags.map((tag) => ({ tagId: tag.id })),
          },
        },
        document: {
          create: {
            filePath: key,
            fileType: fileType,
          },
        },
        ContentEmbedding: {
          create: {
            status: "pending",
          },
        },
      },
    });

    if (!memory) {
      throw new Error("Error while saving document metadata to the db.");
    }

    return {
      success: true,
      message: "Added the document successfully.",
      memory,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error while uploading document.",
    };
  }
}

// On the go tag creation logic
async function tagCreation(tags: string[], userId: string) {
  // check for the tags that already exist
  const existingTags = await prisma.tag.findMany({
    where: {
      title: { in: tags },
      userId,
    },
  });

  const existingTagNames = new Set(existingTags.map((tag) => tag.title));

  // create the missing ones
  const missingTagNames = tags?.filter(
    (tagName) => !existingTagNames.has(tagName),
  );

  await prisma.tag.createMany({
    data:
      missingTagNames?.map((title) => ({
        title,
        userId,
        color: getTagColor(),
      })) ?? [],
  });

  // fetch all the relevant tags again
  const finalTags = await prisma.tag.findMany({
    where: {
      title: { in: tags },
      userId,
    },
  });

  return finalTags;
}

export async function getAllMemories(
): Promise<GetAllMemoriesResponse> {
  try {
    const userId = await requireUserId();
    const memories = await prisma.content.findMany({
      where: {
        userId,
      },
      include: {
        ContentEmbedding: indexingStatus,
        contentTags: {
          select: {
            tag: {
              select: {
                title: true,
                color: true,
              },
            },
          },
        },
        note: {
          select: {
            contentData: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (!memories) {
      throw new Error("Error while fetching memories.");
    }

    return {
      success: true,
      message: "all memories successfully fetched.",
      memories,
    };
  } catch (error) {
    return {
      success: false,
      error: `${error instanceof Error ? error.message : "Error while fetching memories."}`,
    };
  }
}

const memoriesPageSchema = z.object({
  cursor: z.string().uuid().nullish(),
  limit: z.number().int().min(1).max(50).default(12),
  type: z.nativeEnum(ContentType).nullish(),
  tag: z.string().min(1).nullish(),
});

export async function getMemoriesPage(
  params: z.input<typeof memoriesPageSchema>,
): Promise<GetMemoriesPageResponse> {
  try {
    const userId = await requireUserId();
    const parsed = memoriesPageSchema.safeParse(params);

    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message);
    }

    const { cursor, limit, type, tag } = parsed.data;
    const where = {
      userId,
      ...(type && { type }),
      ...(tag && { contentTags: { some: { tag: { title: tag, userId } } } }),
    };

    const [rows, total] = await Promise.all([
      prisma.content.findMany({
        where,
        include: {
          ContentEmbedding: indexingStatus,
          contentTags: {
            select: {
              tag: {
                select: {
                  title: true,
                  color: true,
                },
              },
            },
          },
          note: {
            select: {
              contentData: true,
            },
          },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      }),
      prisma.content.count({ where }),
    ]);

    const hasMore = rows.length > limit;
    const memories = hasMore ? rows.slice(0, limit) : rows;

    return {
      success: true,
      message: "memories page successfully fetched.",
      memories,
      nextCursor: hasMore ? (memories[memories.length - 1]?.id ?? null) : null,
      total,
    };
  } catch (error) {
    return {
      success: false,
      error: `${error instanceof Error ? error.message : "Error while fetching memories."}`,
    };
  }
}

export async function getAllTags(): Promise<GetAllTagsResponse> {
  try {
    const userId = await requireUserId();
    const tags = await prisma.tag.findMany({
      where: {
        userId,
      },
      select: {
        id: true,
        title: true,
        color: true,
      },
    });

    return {
      success: true,
      message: "successfully fetched tags.",
      tags,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Error while fetching tags.",
    };
  }
}

export async function deleteMemory(
  memoryId: string,
): Promise<DeleteMemoryResponse> {
  try {
    const userId = await requireUserId();
    const memory = await prisma.content.findUnique({
      where: {
        id: memoryId,
        userId,
      },
      include: {
        document: {
          select: {
            filePath: true,
          },
        },
      },
    });

    if (!memory) {
      throw new Error("Memory not found.");
    }

    if (memory?.type === ContentType.document && memory.document?.filePath) {
      const response1 = await deleteDocumentFromS3(memory.id);

      if (!response1.success) {
        throw new Error((response1 as ActionError).error);
      }
    }

    await withLockedContent(memoryId, userId, async (tx) => {
      await qdrant.delete(qdrantCollectionName!, {
        wait: true,
        ordering: "strong",
        filter: ownedMemoryPoints(memoryId, userId),
      });
      await tx.content.delete({ where: { id: memoryId, userId } });
    }, 15_000);

    return { success: true, message: "Deleted memory successfully." };
  } catch (error) {
    return {
      success: false,
      error: `${error instanceof Error ? error.message : "Error while deleting document."}`,
    };
  }
}
