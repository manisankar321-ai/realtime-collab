import { useEffect, useState, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "@clerk/react";

export function usePresence(documentId: string | null) {
  const { getToken } = useAuth();
  const [activeEditors, setActiveEditors] = useState<number>(0);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!documentId) return;

    let socket: Socket;

    async function connect() {
      const token = await getToken().catch(() => null);

      socket = io(window.location.origin, {
        path: "/api/socket.io",
        auth: token ? { token } : undefined,
        transports: ["websocket", "polling"],
      });

      socketRef.current = socket;

      socket.on("connect", () => {
        socket.emit("join-document", documentId);
      });

      socket.on("presence-update", ({ count }: { count: number }) => {
        setActiveEditors(count);
      });

      socket.on("disconnect", () => {
        setActiveEditors(0);
      });
    }

    connect();

    return () => {
      if (socketRef.current) {
        socketRef.current.emit("leave-document", documentId);
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [documentId, getToken]);

  return activeEditors;
}
