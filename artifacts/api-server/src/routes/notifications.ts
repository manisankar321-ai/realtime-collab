import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { nanoid } from "nanoid";
import { requireAuth, getUserFromClerkId } from "../lib/auth";
import { MarkNotificationReadParams } from "@workspace/api-zod";

const router = Router();

async function getUserId(clerkId: string) {
  const user = await getUserFromClerkId(clerkId);
  return user?.id ?? null;
}

function formatNotification(n: typeof notificationsTable.$inferSelect) {
  return {
    id: n.id,
    userId: n.userId,
    type: n.type,
    title: n.title,
    message: n.message,
    documentId: n.documentId ?? null,
    documentTitle: n.documentTitle ?? null,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  };
}

router.get("/", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const unreadOnly = req.query.unreadOnly === "true";
  const conditions = unreadOnly
    ? and(eq(notificationsTable.userId, userId), eq(notificationsTable.isRead, false))
    : eq(notificationsTable.userId, userId);
  
  const notifications = await db.select().from(notificationsTable).where(conditions);
  res.json(notifications.map(formatNotification));
});

router.post("/:notificationId/read", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const parsed = MarkNotificationReadParams.safeParse(req.params);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [updated] = await db.update(notificationsTable)
    .set({ isRead: true })
    .where(and(eq(notificationsTable.id, parsed.data.notificationId), eq(notificationsTable.userId, userId)))
    .returning();

  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(formatNotification(updated));
});

router.post("/read-all", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  await db.update(notificationsTable)
    .set({ isRead: true })
    .where(eq(notificationsTable.userId, userId));

  res.status(204).send();
});

export default router;
