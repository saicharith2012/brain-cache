---
name: web-design-guidelines
description: Review web interfaces for accessibility, responsive layout, and interaction issues. Use when asked to audit an existing page, component, or user flow.
---

# Review a web interface

## Inspect the flow

Identify the page or component, the actions users need to complete, and any design requirements supplied for the review. Inspect the relevant markup, styles, and interaction code. When the app is available, exercise the flow in a browser at narrow and wide widths and around any breakpoint where the layout changes. Check the states that affect the flow, including loading, empty, success, and error states where applicable.

## Check the interface

- **Structure and controls.** Check that headings and landmarks reflect the page structure, links navigate, and buttons perform actions. Verify form labels, accessible names for icon-only controls, and meaningful text alternatives for images.
- **Keyboard and focus.** Use Tab, Shift+Tab, Enter, Space, and Escape where appropriate. Check that key actions are reachable, focus is visible and unobscured, and dialogs move and restore focus correctly.
- **Layout and readability.** Look for clipped content, overlapping controls, unexpected horizontal scrolling, and hard-to-reach actions at narrow widths and under zoom. Check contrast in the relevant themes and states, and check that status and errors have cues beyond color.
- **Feedback and motion.** Check whether loading, submission results, and errors are easy to notice. Review how dynamic messages reach assistive technology when needed, whether recovery instructions are actionable, and whether nonessential animation respects reduced-motion preferences.

## Report findings

Put issues that block a user action first. For each finding, name the affected flow and conditions, describe the observed or inferred behavior and its impact, and propose the smallest practical fix. Include a file and line when the source is available. State which checks ran in the browser and which still need runtime verification. Keep the review read-only unless the user asks for fixes.
