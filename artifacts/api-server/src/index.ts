import { createServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import app from "./app";
import { logger } from "./lib/logger";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const httpServer = createServer(app);

const io = new SocketIOServer(httpServer, {
  cors: { origin: "*", methods: ["GET", "POST"] },
  path: "/api/socket.io",
});

const docPresence = new Map<string, Set<string>>();

function leaveDoc(socketId: string, docId: string) {
  const present = docPresence.get(docId);
  if (!present) return;
  present.delete(socketId);
  if (present.size === 0) {
    docPresence.delete(docId);
  } else {
    io.to(docId).emit("presence-update", { count: present.size });
  }
}

io.on("connection", (socket) => {
  let joinedDoc: string | null = null;

  socket.on("join-document", (docId: string) => {
    if (typeof docId !== "string" || !docId) return;

    if (joinedDoc && joinedDoc !== docId) {
      socket.leave(joinedDoc);
      leaveDoc(socket.id, joinedDoc);
    }

    joinedDoc = docId;
    socket.join(docId);

    if (!docPresence.has(docId)) docPresence.set(docId, new Set());
    docPresence.get(docId)!.add(socket.id);

    io.to(docId).emit("presence-update", {
      count: docPresence.get(docId)!.size,
    });
  });

  socket.on("leave-document", (docId: string) => {
    if (typeof docId !== "string") return;
    socket.leave(docId);
    if (joinedDoc === docId) joinedDoc = null;
    leaveDoc(socket.id, docId);
  });

  socket.on("disconnect", () => {
    if (joinedDoc) leaveDoc(socket.id, joinedDoc);
  });
});

httpServer.listen(port, (err?: Error) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }
  logger.info({ port }, "Server listening");
});
