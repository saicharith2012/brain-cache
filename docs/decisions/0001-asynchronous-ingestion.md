# 0001. Run ingestion in a separate worker

**Status** — Implemented. This record documents the design visible in the source.

## Design

The web app persists memories and submits BullMQ jobs through Redis. The worker owns resource extraction, chunking, Gemini document embeddings, and Qdrant writes. Postgres stores the memory and its indexing status. Chat uses Qdrant for retrieval. See the [architecture](../architecture.md) for the full flow.

## Trade-offs

The worker keeps document processing off the web request path and can be deployed independently. Redis and the worker must be available for new memories to become searchable. Postgres, Redis, and Qdrant writes may succeed or fail independently, so retries need to account for partial completion. The [roadmap](../roadmap.md) tracks that work.
