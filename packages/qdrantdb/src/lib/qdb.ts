import { client } from "../index.ts";

export async function getPayloadSchema(
  name = process.env.QDRANT_COLLECTION_NAME || "braincache_embeddings",
) {
  const { payload_schema } = await client.getCollection(name);
  return payload_schema;
}

export async function samplePayloadKeys(
  name = process.env.QDRANT_COLLECTION_NAME || "braincache_embeddings",
  limit = 20,
) {
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new Error("Sample limit must be a positive integer");
  }

  const { points } = await client.scroll(name, {
    limit,
    with_payload: true,
    with_vector: false,
  });

  const keys = new Set<string>();
  for (const { payload } of points) {
    for (const key of Object.keys(payload ?? {})) {
      keys.add(key);
    }
  }

  return { sampledPoints: points.length, keys: [...keys].sort() };
}

export async function createCollection(
  name = process.env.QDRANT_COLLECTION_NAME || "braincache_embeddings",
) {
  if (!(await client.collectionExists(name)).exists) {
    await client.createCollection(name, {
      vectors: {
        size: 3072,
        distance: "Cosine",
      },
    });
  }

  const indexes = await getPayloadSchema(name);

  for (const field of ["userId", "contentId"]) {
    const index = indexes[field];
    if (index) {
      if (index.data_type !== "keyword") {
        throw new Error(`Expected a keyword index on ${name}.${field}`);
      }
      continue;
    }

    await client.createPayloadIndex(name, {
      field_name: field,
      field_schema: "keyword",
      wait: true,
    });
  }
}
