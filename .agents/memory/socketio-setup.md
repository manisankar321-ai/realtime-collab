---
name: Socket.io on API server
description: Socket.io is mounted at /api/socket.io path, wrapping the Express app in an http.createServer in index.ts.
---

Socket.io is attached to the HTTP server in `artifacts/api-server/src/index.ts` (not in `app.ts`).

**Setup pattern:**
```ts
const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: { origin: "*" },
  path: "/api/socket.io",   // must include /api prefix to route through shared proxy
});
httpServer.listen(port);    // listen on httpServer, not app.listen()
```

**Why:** The shared proxy routes `/api` to the API server. Socket.io must use `/api/socket.io` as its path so WebSocket upgrades are routed correctly through the proxy.

**Frontend hook:** `artifacts/collab-editor/src/hooks/use-presence.ts` connects with `path: "/api/socket.io"` and `window.location.origin` as the server URL.

**Presence model:** `join-document` / `leave-document` socket events; server tracks `Map<docId, Set<socketId>>` and broadcasts `presence-update: { count }` to the room.

**Note:** `ClerkClient` from `@clerk/express` does NOT have a `verifyToken` method — skip token verification on the socket server for presence (public count info).
