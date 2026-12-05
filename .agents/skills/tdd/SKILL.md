---
name: tdd
description: Develop a feature or regression fix test-first. Use when the user asks for TDD, red-green-refactor, or a failing test before implementation.
---

# Test-driven development

1. Inspect the relevant behavior, existing tests, and project test commands. Pick one requirement with a visible result and exercise it through the smallest public entry point that can demonstrate it.
2. Write a focused test with an expectation grounded in the requirement. Run it before the implementation change. Confirm the failure points to the missing behavior or bug. Fix setup errors first. If the test passes, check whether the behavior already works or the test missed the problem.
3. Make the smallest production change that satisfies the test, then run it again. Use the existing test framework and real collaborators when practical. Stub external services or other boundaries when needed to keep the test repeatable.
4. Refactor while the tests pass. Add another case when it captures a distinct requirement or failure mode. Rerun the affected suite after the final change.

Report the behavior covered, the failure observed before the fix, and the checks run afterward. If the environment prevents observing either result, state which step is unverified.
