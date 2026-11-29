# Repository Guidelines

Braincache is a personal knowledge store with retrieval-augmented chat. The pnpm and Turborepo workspace includes a Next.js web app and a BullMQ ingestion worker. See the [architecture](docs/architecture.md), [implementation status](docs/progress.md), and [roadmap](docs/roadmap.md) before changing a cross-service flow.

## Engineering workflow

Inspect the current code and working tree before editing. Plan changes that span services, explain trade-offs, and call out new dependencies before adding them. Ask before destructive operations or deployments. Follow the surrounding TypeScript conventions and use the repository's Prettier and ESLint configuration.

## Architecture boundaries

- Keep session checks, user-facing mutations, and chat streaming in `apps/web`. Derive identity from the server session and check ownership before accessing Postgres, Qdrant, or S3. See the [ownership verification milestones](docs/roadmap.md).
- Keep extraction, chunking, document embeddings, and indexing in `apps/ingestion-worker`. Update `packages/common` when changing the queue contract and verify both producer and consumer.
- Keep relational schema changes in `packages/db/prisma` and vector-client configuration in `packages/qdrantdb`. A new content type touches the Prisma enum, shared schemas, web form, and worker dispatch.
- Keep environment secrets in local environment files or the deployment secret store. Update the appropriate example files and Turbo environment configuration when adding build or dev variables. Keep `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` stable across deployments.

## Development and verification

From the root, run `pnpm install`, configure the app and package environments, and start local Redis, Postgres, and Qdrant with `docker compose up -d`. Run `pnpm db:generate` before building or developing. Apply migrations from `packages/db` and provision the configured Qdrant collection before exercising ingestion.

- `pnpm dev` starts both apps. Use `pnpm --filter web dev` or `pnpm --filter ingestion-worker dev` to run one app.
- `pnpm lint`, `pnpm check-types`, and `pnpm build` run the workspace scripts. Run `pnpm --filter ingestion-worker exec tsc --noEmit --incremental false` for a worker change because the worker has no `check-types` script. The worker also has no lint script.
- There is no automated test suite. For ingestion changes, save a note, observe the embedding status, retrieve it in chat, then delete it and verify cleanup. Report which checks ran and any blockers.
- `pnpm format` rewrites files across the workspace. For scoped changes, run Prettier on the edited files.
