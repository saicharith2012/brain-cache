import { Queue } from "bullmq";
import { IngestionJobPayload } from "@repo/common/config";
import {
  redisHostname,
  redisPassword,
  redisPort,
  redisTls,
  redisUsername,
} from "config";

const ingestionQueue = new Queue("ingestion-queue", {
  connection: {
    username: redisUsername || undefined,
    password: redisPassword || undefined,
    host: redisHostname,
    port: redisPort,
    tls: redisTls ? {} : undefined,
  },
});

export async function addIngestionJob({
  userId,
  contentId,
  filePath,
  fileType,
  createdAt,
  title,
  link,
}: IngestionJobPayload) {
  const ingestionData: IngestionJobPayload = {
    userId,
    contentId,
    filePath,
    fileType,
    createdAt,
    title,
    link,
  };

  await ingestionQueue.add("ingestMemory", ingestionData);
  console.log("Ingestion Job added to queue");
}
