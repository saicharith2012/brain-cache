---
name: project-review
description: Review Braincache changes for architecture, correctness, and verification gaps using independent read-only reviewers.
---

# Review Braincache changes

1. Define the scope from the user's request. Default to the current working-tree diff and relevant untracked files. Read the applicable AGENTS.md and trace affected service boundaries.
2. For substantial reviews, delegate independent read-only passes to `architecture-reviewer`, `correctness-reviewer`, and `verification-reviewer`. Wait for all results. When delegation is unavailable or the scope is small, apply the same checks sequentially.
3. Verify and deduplicate findings. Report actionable issues by severity with file and line references, impact, and proposed fixes. State which checks ran and what remains unverified. Keep the review read-only.
