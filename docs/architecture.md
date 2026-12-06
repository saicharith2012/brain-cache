# Architecture

Braincache stores YouTube videos, tweets, web pages, notes, and PDFs for personal recall. The pnpm and Turborepo workspace contains two independently deployed apps. The [README](../README.md) includes the project diagram.

## Components and data ownership

- [Web app](../apps/web) runs Next.js 15 App Router with React 19 and Tailwind v4. NextAuth v4 supports credentials and Google sign-in with JWT sessions. The dashboard checks the session. TanStack Query hooks call Server Actions for memories and tags. The memory map builds connections from shared tags and uses a force layout. The landing-page recall demo is separate from live dashboard chat.
- [Postgres and Prisma](../packages/db/prisma/schema.prisma) store accounts, memories, tags, note text, document metadata, and per-memory embedding status. S3 stores PDF bytes.
- [Ingestion worker](../apps/ingestion-worker/src/index.ts) consumes BullMQ jobs from Redis and owns extraction, chunking, embedding, and indexing. The web app and worker share the job contract in [packages/common](../packages/common).
- [Qdrant](../packages/qdrantdb) stores vectors with chunk text, content ID, content type, title, and owner ID. The repository includes a collection creation helper configured for 768 dimensions and cosine similarity. The worker requires the collection to exist before indexing.
- [Shared UI](../packages/ui) provides compiled components and icons. The remaining tooling packages share lint, TypeScript, and Tailwind configuration.

## Save, index, and delete

The web app saves the memory and creates a pending embedding record in Postgres. For PDFs, the browser first uploads to S3 with a presigned URL. New uploads use a per-user key prefix, and the save action checks that prefix before storing the key. Document download signing resolves the stored key from an owned record. The browser then calls a separate ingestion action with the memory ID. The action checks ownership and builds the job from the persisted memory. The worker dispatches to a handler for the content type, splits extracted text, embeds chunks using Gemini's `RETRIEVAL_DOCUMENT` task, and upserts them to Qdrant. It records `ready` after indexing or `failed` through the worker failure handler.

Deletion removes the PDF from S3 when applicable, deletes Qdrant points by content ID and owner ID, then deletes the Postgres memory. These operations span independent services. See the [reliability gaps](progress.md#known-issues-and-pending-work).

## Recall

[The chat route](../apps/web/app/api/chat/route.ts) requires a server session and a valid question, embeds the question with Gemini using `RETRIEVAL_QUERY`, retrieves up to three Qdrant chunks scoped by the session user ID, and sends the question and retrieved memory excerpts to DeepSeek Flash through the OpenAI SDK, and streams the answer as plain text. The response includes deduplicated retrieved-memory metadata in the URI-encoded `X-Braincache-Sources` header. The [roadmap](roadmap.md) tracks live ownership verification.

## Deployment

[GitHub Actions](../.github/workflows) build Docker images on path-filtered pushes to `master`, publish them to Docker Hub, and deploy over SSH. The [deploy scripts](../scripts/deploy) load secrets from AWS Systems Manager Parameter Store. Changes to the shared common, database, and Qdrant packages trigger both workflows. The repository has no pull request workflow for lint, type checks, or tests. Local Docker Compose supplies Redis, Postgres, and Qdrant.

The [EC2 Redis runbook](deploy-redis.md) covers Redis provisioning, the coordinated app cutover, and recovery of pending ingestion from Postgres.

For local chat, set `DEEPSEEK_API_KEY` in `apps/web/.env`. Before deploying the web app, provision the key as a SecureString at `/brain-cache/prod/web/DEEPSEEK_API_KEY` in AWS Systems Manager Parameter Store. Both apps still use the Google API key for embeddings.

YouTube ingestion fetches existing captions through Supadata. Set `SUPADATA_API_KEY` in `apps/ingestion-worker/.env` for local development and as a SecureString at `/brain-cache/prod/worker/SUPADATA_API_KEY` for production.
