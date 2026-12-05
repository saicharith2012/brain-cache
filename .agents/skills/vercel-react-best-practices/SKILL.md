---
name: vercel-react-best-practices
description: Review or improve React and Next.js rendering, data fetching, and bundle performance. Use when diagnosing a slow route or evaluating a proposed frontend performance change.
---

# React and Next.js performance

Identify the installed framework versions and router, then trace the affected route or interaction from data fetching to rendering. Choose a measurement that matches the symptom, such as request timing, client bundle size, or render duration. Capture a baseline when the app and tools are available.

- **Data loading.** Look for duplicate requests and waits between reads that can run independently. Before moving or caching a read, verify its dependency, authorization, data visibility, and freshness requirements.
- **Client JavaScript.** In Next.js App Router, inspect client entry points, browser-only dependencies, and the data passed to interactive components. Check whether a narrower client boundary or loading a heavy feature when needed would improve the affected route. [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- **Rendering.** Trace state or context updates to the parts of the tree that rerender. Profile expensive interactions where possible. Apply memoization when it addresses an identified cost and fits the component's update behavior. [React Profiler](https://react.dev/reference/react/Profiler)

Prioritize changes supported by the observed bottleneck. Use official guidance matching the installed version for framework-specific changes. Verify the same flow and measurement after a change, then report measured results and any remaining hypotheses.
