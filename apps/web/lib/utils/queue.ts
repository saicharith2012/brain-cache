import { setTimeout as delay } from "node:timers/promises";
import { Queue } from "bullmq";
import type { IngestionJobPayload } from "@repo/common/config";
import {
  INGESTION_JOB,
  INGESTION_QUEUE,
  ingestionJobOptions,
} from "@repo/common/ingestion";
import {
  redisHostname,
  redisPassword,
  redisPort,
  redisTls,
  redisUsername,
} from "config";

const ingestionQueue = new Queue<IngestionJobPayload>(INGESTION_QUEUE, {
  connection: {
    username: redisUsername || undefined,
    password: redisPassword || undefined,
    host: redisHostname,
    port: redisPort,
    tls: redisTls ? {} : undefined,
    connectTimeout: 5000,
    commandTimeout: 5000,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
  },
});

export async function addIngestionJob(data: IngestionJobPayload) {
  const connectionDeadline = new AbortController();
  try {
    await Promise.race([
      ingestionQueue.waitUntilReady(),
      delay(5000, undefined, { signal: connectionDeadline.signal }).then(() => {
        throw new Error("Redis did not become ready");
      }),
    ]);
  } finally {
    connectionDeadline.abort();
  }

  const options = ingestionJobOptions(data.contentId);
  const existing = await ingestionQueue.getJob(options.jobId);
  if (
    existing &&
    (existing.data.contentId !== data.contentId ||
      existing.data.userId !== data.userId)
  ) {
    throw new Error("The existing queue job does not match the saved memory");
  }
  const state = await existing?.getState();
  if (existing && (state === "failed" || state === "completed")) {
    await existing.retry(state, {
      resetAttemptsMade: true,
      resetAttemptsStarted: true,
    });
    return "queued";
  }
  if (state && state !== "unknown") return "in-progress";

  await ingestionQueue.add(INGESTION_JOB, data, options);
  return "queued";
}
