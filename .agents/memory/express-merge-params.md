---
name: Express mergeParams typing
description: When using Router({ mergeParams: true }), req.params values are typed as string | string[], not string — must cast.
---

When a sub-router is created with `Router({ mergeParams: true })`, Express types all `req.params` values as `string | string[]`. Drizzle `eq()` and other functions that expect `string` will fail the typecheck.

**Fix:** Always destructure with an explicit cast:
```ts
const id = req.params.id as string;
const commentId = req.params.commentId as string;
```

**Why:** Express's type definitions don't narrow the param type for merged routers. This is a known upstream gap.

**How to apply:** Any route file that uses `Router({ mergeParams: true })` — check every `req.params.*` access.
