# Implementation Progress

Status reflects commit `fb9a34c` and the local working tree inspected on 2026-11-30. See the [roadmap](roadmap.md) for proposed implementation order.

## Completed in the repository

- Credentials and Google sign-in, a session-gated dashboard, personal tags, and memory creation and deletion.
- Save flows and ingestion handlers for notes, PDFs, YouTube videos, tweets, and web pages. The worker writes vectors and records pending, ready, or failed embedding status across the save and ingestion flow.
- Streaming RAG chat with retrieved-source metadata, plus a tag-based memory map and memory drawer.
- Local service definitions and separate Docker build and deployment workflows for web and worker.
- Repository-scoped `$project-review` workflow with independent architecture, correctness, and verification reviewers.

## Authorization changes in the working tree

- Chat requires a session and uses its user ID to scope vector retrieval.
- Memory and tag actions derive identity from the session. S3 downloads and deletions resolve the object key from owned records, and ingestion builds jobs from owned content.

## Known issues and pending work

- **Historical data.** Legacy document references and older queue jobs and vectors may contain associations accepted before the session-based ownership checks. Verify their provenance and reconcile historical data before relying on tenant isolation.
- **Ownership verification.** Run the anonymous, owner, and cross-account checks in the [roadmap](roadmap.md) against local fixtures, including a verified document with a legacy S3 key.
- **Ingestion recovery.** Saving and enqueueing happen in separate calls, so enqueue failure can leave a pending row. Jobs generate fresh Qdrant point IDs, so reprocessing can leave duplicate vectors. Define retry and reconciliation behavior.
- **Deletion recovery.** S3, Qdrant, and Postgres deletions run sequentially. A downstream failure can leave a partially deleted memory. Define retry behavior and coordination with in-flight ingestion.
- **Verification coverage.** The repo has no automated test suite. The worker's `test` script is a failing placeholder and the root type-check task has no worker script to invoke.

## Verification

- `pnpm --filter web lint` and `pnpm --filter @repo/ui lint` passed on 2026-11-30. The web, shared UI, and ingestion worker passed `pnpm --filter <package> exec tsc --noEmit --incremental false`.
- Build and live checks were skipped. The build can fetch fonts or tooling, and live ingestion and recall require configured services and Gemini, and chat also requires a DeepSeek key.
