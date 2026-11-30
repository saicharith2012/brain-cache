import { samplePayloadKeys } from "../lib/qdb.ts";

const [, , collection, limit] = process.argv;
const result = await samplePayloadKeys(
  collection,
  limit === undefined ? undefined : Number(limit),
);
console.log(JSON.stringify(result, null, 2));
