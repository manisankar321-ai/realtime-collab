# CollabDocs

A production-grade real-time collaborative document editing platform — Google Docs for your team, built with modern full-stack best practices.

![CollabDocs](https://img.shields.io/badge/CollabDocs-Real--time%20Collaboration-emerald)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)
![Node.js](https://img.shields.io/badge/Node.js-24-green)
![License](https://img.shields.io/badge/license-MIT-blue)

---

## Features

- **Rich Text Editing** — Tiptap/ProseMirror editor with bold, italic, headings, lists, blockquote, code blocks, undo/redo
- **Real-time Presence** — Live active editor count via Socket.io WebSockets
- **Role-based Access Control** — Owner / Editor / Commenter / Viewer roles per document
- **Threaded Comments** — Create, reply, edit, delete, and resolve comment threads
- **Version History** — Manual checkpoints + restore to any previous version
- **Collaborator Management** — Invite by email, update roles, remove collaborators
- **Notifications** — Bell icon with unread count for comments, mentions, and invites
- **Full-text Search** — Search across all your documents from the dashboard
- **Clerk Authentication** — Secure sign-in/sign-up with social providers

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + Tailwind CSS + shadcn/ui |
| Editor | Tiptap (ProseMirror) |
| Routing | wouter |
| State | TanStack Query |
| Auth | Clerk |
| Real-time | Socket.io |
| Backend | Express 5 + Node.js 24 |
| Database | PostgreSQL + Drizzle ORM |
| Validation | Zod |
| API Contract | OpenAPI 3.0 + Orval codegen |
| Package Manager | pnpm workspaces |

---

## Project Structure

```
collabdocs/
├── artifacts/
│   ├── collab-editor/        # React + Vite frontend
│   │   └── src/
│   │       ├── pages/        # dashboard, editor, landing, settings
│   │       ├── components/   # layout, editor, notifications, UI
│   │       └── hooks/        # use-debounce, use-presence, use-toast
│   └── api-server/           # Express + Socket.io backend
│       └── src/
│           ├── routes/       # documents, collaborators, comments, versions, notifications, users
│           ├── lib/          # auth helpers, logger
│           └── middlewares/  # Clerk proxy
├── lib/
│   ├── db/                   # Drizzle ORM schema + migrations
│   ├── api-spec/             # OpenAPI 3.0 spec (source of truth)
│   ├── api-client-react/     # Generated React Query hooks
│   └── api-zod/              # Generated Zod validation schemas
├── pnpm-workspace.yaml
└── package.json
```

---

## Getting Started

### Prerequisites

- Node.js 20+
- pnpm 9+
- PostgreSQL database

### Installation

```bash
# Clone the repo
git clone https://github.com/manisankar321-ai/realtime-collab.git
cd realtime-collab

# Install dependencies
pnpm install
```

### Environment Variables

Create `.env` files or set the following environment variables:

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/collabdocs

# Clerk Auth (get from clerk.com)
CLERK_SECRET_KEY=sk_...
CLERK_PUBLISHABLE_KEY=pk_...
VITE_CLERK_PUBLISHABLE_KEY=pk_...

# Server
PORT=8080
```

### Database Setup

```bash
# Push schema to database
pnpm --filter @workspace/db run push
```

### Development

```bash
# Run the API server
pnpm --filter @workspace/api-server run dev

# Run the frontend (in a separate terminal)
pnpm --filter @workspace/collab-editor run dev
```

### Codegen (after changing OpenAPI spec)

```bash
pnpm --filter @workspace/api-spec run codegen
```

### Typecheck

```bash
pnpm run typecheck
```

---

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/healthz` | Health check |
| POST | `/api/users/sync` | JIT user provisioning after sign-in |
| GET | `/api/documents` | List user's documents |
| POST | `/api/documents` | Create document |
| GET | `/api/documents/:id` | Get document |
| PATCH | `/api/documents/:id` | Update document |
| DELETE | `/api/documents/:id` | Soft-delete document |
| GET | `/api/documents/:id/collaborators` | List collaborators |
| POST | `/api/documents/:id/collaborators` | Invite collaborator |
| GET | `/api/documents/:id/comments` | List comments |
| POST | `/api/documents/:id/comments` | Create comment |
| GET | `/api/documents/:id/versions` | List version history |
| POST | `/api/documents/:id/versions` | Save version checkpoint |
| GET | `/api/notifications` | List notifications |
| WS | `/api/socket.io` | Real-time presence |

---

## Architecture Decisions

- **Contract-first API** — OpenAPI spec drives generated hooks and Zod schemas
- **JIT user provisioning** — Users are created in the DB on first sign-in via `/api/users/sync`
- **Soft deletes** — Documents use an `isDeleted` flag; only the owner can delete
- **Tiptap content** — Stored as JSON string in `documents.content`
- **Socket.io presence** — Per-document rooms track connected sockets, broadcasting live editor count

---

## License

MIT
