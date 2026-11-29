"use server";
import { requireUserId } from "lib/auth/session";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  awsAccessKeyId,
  awsRegion,
  awsS3BucketName,
  awsSecretAccessKey,
} from "../config";
import { FileSchema, fileSchema } from "@repo/common/config";
import { uploadPrefix } from "lib/uploads";
import { nanoid } from "nanoid";
import prisma from "@repo/db/client";
import {
  ActionError,
  ActionSuccess,
  GenerateUploadPresignedUrlResponse,
  GetDocumentPresignedUrlResponse,
} from "../types/global";

const s3Client = new S3Client({
  region: awsRegion,
  credentials: {
    accessKeyId: awsAccessKeyId!,
    secretAccessKey: awsSecretAccessKey!,
  },
});

export async function generateUploadPresignedUrl(
  input: FileSchema
): Promise<GenerateUploadPresignedUrlResponse> {
  try {
    const userId = await requireUserId();
    const parsedData = fileSchema.parse(input);

    const key = `${uploadPrefix(userId)}${nanoid()}`;

    const command = new PutObjectCommand({
      Bucket: awsS3BucketName!,
      Key: key,
      ContentType: parsedData.fileType,
    });

    const url = await getSignedUrl(s3Client, command, { expiresIn: 60 });

    return {success: true, uploadUrl: url, key };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error while generating upload presigned url.",
    };
  }
}

export async function getDocumentPresignedUrl(
  docId: string
): Promise<GetDocumentPresignedUrlResponse | ActionError> {
  try {
    const userId = await requireUserId();
    const doc = await prisma.content.findUnique({
      where: {
        id: docId,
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

    if (!doc?.document?.filePath) {
      throw new Error("Document not found");
    }

    const command = new GetObjectCommand({
      Bucket: awsS3BucketName,
      Key: doc.document.filePath,
    });

    const url = await getSignedUrl(s3Client, command, { expiresIn: 500 });

    return { url };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error while creating get document presigned url.",
    };
  }
}

export async function deleteDocumentFromS3(
  contentId: string
): Promise<ActionSuccess | ActionError> {
  try {
    const userId = await requireUserId();
    const memory = await prisma.content.findUnique({
      where: { id: contentId, userId },
      select: { document: { select: { filePath: true } } },
    });
    const key = memory?.document?.filePath;
    if (!key) {
      throw new Error("Document not found");
    }

    const deleteCommand = new DeleteObjectCommand({
      Bucket: awsS3BucketName,
      Key: key,
    });

    await s3Client.send(deleteCommand);

    return { success: true, message: "deleted from s3 successfully." };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error while deleting document from s3.",
    };
  }
}
