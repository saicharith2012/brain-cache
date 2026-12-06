import assert from "node:assert/strict";
import test from "node:test";
import { UnrecoverableError } from "bullmq";
import type { IngestionJobPayload } from "@repo/common/config";
import { ingestionJobOptions } from "@repo/common/ingestion";
import { ingestionPoints, validateIngestionSource } from "./ingestion.js";

const memory: IngestionJobPayload = {
  userId: "owner",
  contentId: "memory",
  fileType: "note",
  createdAt: new Date(0),
};

test("repeating an ingest overwrites its points and preserves owner and chunk boundaries", () => {
  const first = ingestionPoints(
    memory,
    ["one", "two"],
    [
      [1, 2],
      [2, 1],
    ],
  );
  const retry = ingestionPoints(memory, ["updated"], [[3, 4]]);
  const otherOwner = ingestionPoints(
    { ...memory, userId: "other" },
    ["one"],
    [[1, 2]],
  );

  assert.equal(first[0]?.id, retry[0]?.id);
  assert.notEqual(first[0]?.id, first[1]?.id);
  assert.notEqual(first[0]?.id, otherOwner[0]?.id);
  assert.equal(retry[0]?.payload.chunkText, "updated");
});

test("incomplete embeddings cannot replace a memory's previous index", () => {
  assert.throws(
    () => ingestionPoints(memory, ["one", "two"], [[1], []]),
    /incomplete/,
  );
});

test("permanent input errors bypass the retry budget", () => {
  assert.throws(
    () =>
      validateIngestionSource({
        ...memory,
        fileType: "document",
        filePath: `uploads/other/${"x".repeat(21)}`,
      }),
    UnrecoverableError,
  );
  assert.throws(
    () =>
      validateIngestionSource({
        ...memory,
        fileType: "link",
        link: "file:///missing",
      }),
    UnrecoverableError,
  );
  assert.doesNotThrow(() =>
    validateIngestionSource({
      ...memory,
      fileType: "document",
      filePath: `uploads/owner/${"x".repeat(21)}`,
    }),
  );
});

test("job options deduplicate a memory and bound retry and retention costs", () => {
  const options = ingestionJobOptions(memory.contentId);
  assert.equal(options.jobId, "ingest-memory");
  assert.equal(options.attempts, 3);
  assert.deepEqual(options.backoff, { type: "exponential", delay: 5000 });
  assert.equal(options.removeOnComplete.count, 500);
  assert.equal(options.removeOnFail.count, 1000);
});
