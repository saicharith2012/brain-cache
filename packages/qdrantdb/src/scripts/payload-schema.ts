import { getPayloadSchema } from "../lib/qdb.ts";

const schema = await getPayloadSchema(process.argv[2]);
console.log(JSON.stringify(schema, null, 2));
