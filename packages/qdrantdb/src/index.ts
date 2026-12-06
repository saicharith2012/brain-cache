import { QdrantClient } from "@qdrant/js-client-rest";
import dotenv from "dotenv";
dotenv.config();

export function createQdrantClient(timeout?: number) {
  return new QdrantClient({
    url: process.env.QDRANT_URL,
    apiKey: process.env.QDRANT_APIKEY || undefined,
    checkCompatibility: false,
    timeout,
  });
}

export const client = createQdrantClient();

export function ownedMemoryPoints(contentId: string, userId: string) {
  return {
    must: [
      { key: "userId", match: { value: userId } },
      { key: "contentId", match: { value: contentId } },
    ],
  };
}
