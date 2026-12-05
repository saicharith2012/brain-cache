---
name: commit-message
description: Draft a Git commit message from staged changes or a user-specified diff. Use when asked to write, suggest, or refine a commit message.
---

# Draft a commit message

## Identify the changes

- Find the repository root and inspect the requested diff. If the user gives no scope, use `git diff --cached` and check `git status --short` to distinguish staged, unstaged, and untracked work. For a mixed working tree, base the draft on the staged changes unless the user requests a wider scope.
- If the selected scope is empty, say so and mention other available changes briefly. If the user explicitly includes untracked files, inspect their relevant content because Git's default diffs omit them.

## Choose the wording

1. Follow the user's requested format, then documented repository conventions, then the style of recent comparable commits. Use `git log --no-merges -n 10 --format=%s` when the repository guidance leaves the format open.
2. Lead with the most meaningful change. Use a concise imperative subject by default. Use a prefix or scope when the repository uses one or the user requests it.
3. If the format allows a body, add one only when the reason, trade-off, or compatibility impact would help the reader. Ground every claim in the diff or supplied context. Include issue links and trailers only when the user or repository calls for them and the details are known.

Return one ready-to-copy draft by default. Mention a scope ambiguity separately if it affects what the draft covers. Drafting is read-only. Stage, commit, or change Git settings only when the user explicitly requests that separate action.
