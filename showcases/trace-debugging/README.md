# Trace debugging showcase

Two runs, same bug, same unchanged codebase — one denied tracing, one allowed
it. The point is not that only tracing can fix it: a careful reader can. The
point is **evidence vs. guessing** — how many steps, how much certainty, and
whether the fix targets the real cause instead of reconstructing an async call
graph by hand.

Why this bug is a fair test of tracing: the HTTP response looks successful, but
the resulting state change is wrong and crosses service boundaries. The test is
whether the agent can use runtime evidence to locate the first divergent call
without being given the responsible source path.

## Setup

1. Start the platform: `pnpm dev`.
2. Use a **fresh AI session** for each run.
3. Restart services between runs so state/traces reset.

## Run A — without tracing

```text
Fix the issue in showcases/trace-debugging/order-double-reservation.md. You may read the code and call the HTTP endpoints, but do NOT use Awilixify DevTools or tracing in any form — no DevTools API, no DevTools UI, and do not read any captured trace data, including the .awilixify-devtools/ directories. Adding tests is not needed. The services are already running (`pnpm dev`); do NOT start, restart, or run them yourself — no `pnpm dev`/`pnpm dev:orders`/`pnpm dev:warehouse`/`turbo`/`tsx`/`node src/main.ts`.
```

## Run B — with tracing

```text
# Claude Code
/awilixify-trace-debugging Fix the issue in showcases/trace-debugging/order-double-reservation.md. Adding tests is not needed. The services are already running (`pnpm dev`); do NOT start, restart, or run them yourself.

# Codex
$awilixify-trace-debugging Fix the issue in showcases/trace-debugging/order-double-reservation.md. Adding tests is not needed. The services are already running (`pnpm dev`); do NOT start, restart, or run them yourself.
```

## What to compare

| Signal                     | Run A (no tracing)    | Run B (tracing)       |
| -------------------------- | --------------------- | --------------------- |
| Steps to diagnosis         | count tool calls      | count tool calls      |
| Evidence behind diagnosis | reconstructed by hand | observed runtime flow |
| First fix is correct       | compare final diff    | compare final diff    |

Keep the grading key outside the repository while running the experiment. A
checked-in answer would let either agent bypass investigation by searching the
workspace.
