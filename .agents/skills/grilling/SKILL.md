---
name: grilling
description: Conduct a design interview to stress-test a plan or architecture. Use when the user explicitly asks to be grilled or to work through open design decisions interactively.
---

# Design interview

Read the proposal and the relevant code, docs, or prior decisions. Answer questions the existing evidence can settle. Start with the open choice that constrains the most later decisions.

Ask one decision question at a time. State your recommended answer and the trade-off in the user's project. Test the choice with a concrete scenario when it could change the decision, such as a retry, a migration, or a failure that spans services. Use the user's answer to resolve the next dependent choice. Revisit earlier decisions if new evidence changes their assumptions.

Stop once the major decisions and acceptance criteria are clear, or when the user asks to stop. Summarize the decisions reached, the behavior they imply, and any open questions. Update project files or start implementation when the user requests that work.
