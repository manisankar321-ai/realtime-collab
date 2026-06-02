---
name: Recursive async return type
description: TypeScript cannot infer the return type of a recursive async function — always annotate it explicitly.
---

TypeScript raises `TS7022 implicitly has type 'any'` and `TS7024 Function implicitly has return type 'any'` when an async function calls itself recursively without an explicit return type.

**Fix:** Always add `Promise<YourType>` to recursive async functions:
```ts
type EnrichedComment = { id: string; replies: EnrichedComment[]; ... };

async function enrichComment(c: typeof commentsTable.$inferSelect): Promise<EnrichedComment> {
  const replies = await Promise.all((await fetchReplies(c.id)).map(r => enrichComment(r)));
  return { ...c, replies };
}
```

**Why:** TypeScript resolves return types lazily; when the function references itself in the return, it hits a circular inference cycle. An explicit annotation breaks the cycle.
