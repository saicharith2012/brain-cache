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
- **Ingestion recovery.** BullMQ retries transient errors, and deterministic Qdrant IDs let a retry replace existing chunks. The worker can automatically recover pending saves from a configured rollout timestamp after an enqueue failure. Owners can also retry indexing manually.
- **Deletion recovery.** Final indexing and vector deletion take the same Postgres row lock. S3, Qdrant, and Postgres deletions can still fail independently.
- **Verification coverage.** The worker has focused tests for ingestion IDs and retry options. Run its type check separately from the workspace type check.

## Verification

- `pnpm --filter web lint` and `pnpm --filter @repo/ui lint` passed on 2026-11-30. The web, shared UI, and ingestion worker passed `pnpm --filter <package> exec tsc --noEmit --incremental false`.
- Build and live checks were skipped. The build can fetch fonts or tooling, and live ingestion and recall require configured services and Gemini, and chat also requires a DeepSeek key.
