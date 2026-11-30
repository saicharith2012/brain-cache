# Roadmap

These are proposed milestones based on the [current implementation and known issues](progress.md).

1. **Reconcile data created before session-based ownership checks.** Verify legacy S3 references using trusted provenance and isolate any that cannot be verified. Reconcile old queued jobs against authoritative records and rebuild vectors from verified sources where the old ingestion contract was used. Accept when every eligible legacy reference is verified, old jobs are reconciled, and the active index contains only data from verified sources.
2. **Verify chat ownership.** With local fixtures and two test accounts, confirm anonymous requests return 401, malformed questions return 400 for a signed-in user, and the other account receives no sources from the owner's memory. Confirm that the owner receives a streamed response and the expected source header.
3. **Verify Server Action ownership.** Use the same two accounts to check that memory and tag lists are scoped, cross-account deletion, S3 signing and ingestion are denied, and owner operations succeed. Include one newly uploaded document and one verified document with a legacy object key.
4. **Make ingestion and deletion recoverable.** Define how to recover a saved memory after queue submission fails, prevent duplicate chunks after retries, and reconcile partial cleanup and deletion during ingestion. Verify with controlled failures in each service boundary.
5. **Automate lifecycle regression checks.** Extend the authorization checks with a repeatable integration flow for saving, indexing, recalling, and deleting a note. Add a worker type-check task and run the checks in CI.

## Deferred product improvements

- **Show which memories are available in chat.** Display the indexing state on each memory card so users can distinguish memories that are pending, ready, or unavailable for querying. When ingestion fails, keep the saved memory visible and show a short, actionable reason, such as missing or inaccessible YouTube captions.
- **Classify pasted links automatically.** Use one link input and a deterministic classifier based on parsed hostnames and paths. Recognize YouTube watch, Shorts, and share URLs as videos, X and Twitter status URLs as tweets, and other valid HTTP(S) URLs as webpages. Validate the classification on the server before enqueueing ingestion.
