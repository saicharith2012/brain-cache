import { createCollection } from "../lib/qdb.ts";

await createCollection(process.argv[2]);
