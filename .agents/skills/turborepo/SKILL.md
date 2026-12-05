---
name: turborepo
description: Configure or troubleshoot Turborepo task scheduling, cache behavior, or environment variables in a monorepo.
---

# Turborepo task configuration

Identify the installed Turbo version, package manager, workspaces, and affected task. Read the root and relevant package configuration, package scripts, and CI invocation together. Reproduce the issue with the smallest relevant task and workspace selection.

- **Task order.** Check whether each relevant package defines the task. Follow the workspace dependencies and task prerequisites to confirm which package should run first. Add prerequisites where a task needs an earlier result. [Configuring tasks](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks)
- **Caching.** Check whether a cache hit restores the generated files downstream tasks expect, and whether a relevant input change invalidates the result. Keep custom inputs broad enough to cover everything the task reads. Treat persistent tasks and tasks with external side effects according to how they run and what they produce. [Configuring tasks](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks)
- **Environment.** Check how the task receives variables locally and in CI. Include output-affecting variables or environment files in the cache inputs as appropriate. Use passthrough for values that must be available to the process without changing the result. Inspect variable names and declarations without printing secret values. [Environment variables](https://turborepo.dev/docs/crafting-your-repository/using-environment-variables)

Use the installed version's dry-run or graph option to verify task selection and order. A dry run shows planned work. For cache fixes, verify artifact restoration and invalidation with scoped runs when safe, and state which checks ran. [Turbo run reference](https://turborepo.dev/docs/reference/run)
