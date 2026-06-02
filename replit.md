# CollabDocs

A production-grade real-time collaborative document editing platform — Google Docs for your team, built with modern full-stack best practices.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port assigned by workflow)
- `pnpm --filter @workspace/collab-editor run dev` — run the frontend
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (auto-provisioned)
- Required env: `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` — Clerk auth (auto-provisioned)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 18 + Vite + Tiptap editor + wouter routing
- API: Express 5 + Socket.io (WebSocket real-time)
- Auth: Clerk (Replit-managed)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/db/src/schema/` — DB schema (users, documents, collaborators, comments, versions, notifications)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/lib/auth.ts` — Clerk auth helpers + JIT user provisioning
- `artifacts/collab-editor/src/` — React frontend

## Architecture decisions

- **Clerk auth** for authentication — Replit-managed, no local JWT/bcrypt
- **JIT user provisioning** — users are created in `users` table on first sign-in via `POST /api/users/sync`
- **Soft-delete on documents** — `isDeleted` flag, only owner can delete
- **Role enum** (`owner | editor | commenter | viewer`) stored in `collaborators` table
- **Tiptap editor content** stored as JSON string in `documents.content`
- **Socket.io** on the API server for real-time presence/editing (upgrade from Express HTTP server)

## Product

CollabDocs enables teams to collaborate on documents in real time. Key features:
- Document CRUD with role-based access (owner/editor/commenter/viewer)
- Rich text editor (Tiptap/ProseMirror) with toolbar
- Threaded comments with replies and resolve/reopen
- Version history with manual checkpoints and restore
- Real-time presence (active editors count)
- Notifications for comments, mentions, invites
- Full-text search across documents

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after changing `lib/api-spec/openapi.yaml`
- Always run `pnpm --filter @workspace/db run push` after changing schema files
- `documents/summary` route must be registered BEFORE `documents/:id` in the router or it matches as an ID
- Clerk keys are auto-provisioned — do not set them manually

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `.local/skills/clerk-auth/references/setup-and-customization.md` for Clerk wiring details
