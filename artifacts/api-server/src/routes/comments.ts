import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { commentsTable, usersTable, documentsTable, collaboratorsTable } from "@workspace/db";
import { eq, and, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { requireAuth, getUserFromClerkId } from "../lib/auth";
import { CreateCommentBody, UpdateCommentBody, UpdateCommentParams, DeleteCommentParams, ResolveCommentParams, ReplyToCommentBody, ReplyToCommentParams } from "@workspace/api-zod";

const router = Router({ mergeParams: true });

async function getUserId(clerkId: string) {
  const user = await getUserFromClerkId(clerkId);
  return user?.id ?? null;
}

async function canAccess(documentId: string, userId: string) {
  const doc = await db.select().from(documentsTable).where(eq(documentsTable.id, documentId)).limit(1);
  if (doc.length === 0) return false;
  if (doc[0].ownerId === userId) return true;
  const collab = await db.select().from(collaboratorsTable)
    .where(and(eq(collaboratorsTable.documentId, documentId), eq(collaboratorsTable.userId, userId))).limit(1);
  return collab.length > 0;
}

type EnrichedComment = {
  id: string;
  documentId: string;
  parentId: string | null;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  text: string;
  isResolved: boolean;
  selectionStart: number | null;
  selectionEnd: number | null;
  createdAt: string;
  updatedAt: string;
  replies: EnrichedComment[];
};

async function enrichComment(comment: typeof commentsTable.$inferSelect): Promise<EnrichedComment> {
  const author = await db.select().from(usersTable).where(eq(usersTable.id, comment.authorId)).limit(1);
  const replies = await db.select().from(commentsTable).where(eq(commentsTable.parentId, comment.id));
  const enrichedReplies = await Promise.all(replies.map(r => enrichComment(r)));

  return {
    id: comment.id,
    documentId: comment.documentId,
    parentId: comment.parentId ?? null,
    authorId: comment.authorId,
    authorName: author[0]?.displayName ?? "Unknown",
    authorAvatarUrl: author[0]?.avatarUrl ?? null,
    text: comment.text,
    isResolved: comment.isResolved,
    selectionStart: comment.selectionStart ?? null,
    selectionEnd: comment.selectionEnd ?? null,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
    replies: enrichedReplies,
  };
}

router.get("/", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const id = req.params.id as string;
  if (!(await canAccess(id, userId))) { res.status(403).json({ error: "Forbidden" }); return; }

  const topLevel = await db.select().from(commentsTable)
    .where(and(eq(commentsTable.documentId, id), isNull(commentsTable.parentId)));
  
  const enriched = await Promise.all(topLevel.map(c => enrichComment(c)));
  res.json(enriched);
});

router.post("/", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const id = req.params.id as string;
  const body = CreateCommentBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  if (!(await canAccess(id, userId))) { res.status(403).json({ error: "Forbidden" }); return; }

  const [comment] = await db.insert(commentsTable).values({
    id: nanoid(),
    documentId: id,
    authorId: userId,
    text: body.data.text,
    selectionStart: body.data.selectionStart ?? null,
    selectionEnd: body.data.selectionEnd ?? null,
  }).returning();

  res.status(201).json(await enrichComment(comment));
});

router.patch("/:commentId", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const commentId = req.params.commentId as string;
  const body = UpdateCommentBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const comments = await db.select().from(commentsTable).where(eq(commentsTable.id, commentId)).limit(1);
  if (comments.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  if (comments[0].authorId !== userId) { res.status(403).json({ error: "Not author" }); return; }

  const [updated] = await db.update(commentsTable)
    .set({ text: body.data.text, updatedAt: new Date() })
    .where(eq(commentsTable.id, commentId))
    .returning();

  res.json(await enrichComment(updated));
});

router.delete("/:commentId", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const commentId = req.params.commentId as string;
  const comments = await db.select().from(commentsTable).where(eq(commentsTable.id, commentId)).limit(1);
  if (comments.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  if (comments[0].authorId !== userId) { res.status(403).json({ error: "Not author" }); return; }

  await db.delete(commentsTable).where(eq(commentsTable.id, commentId));
  res.status(204).send();
});

router.post("/:commentId/resolve", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const commentId = req.params.commentId as string;
  const [updated] = await db.update(commentsTable)
    .set({ isResolved: true, updatedAt: new Date() })
    .where(eq(commentsTable.id, commentId))
    .returning();

  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichComment(updated));
});

router.post("/:commentId/replies", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const id = req.params.id as string;
  const commentId = req.params.commentId as string;
  const body = ReplyToCommentBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  if (!(await canAccess(id, userId))) { res.status(403).json({ error: "Forbidden" }); return; }

  const [reply] = await db.insert(commentsTable).values({
    id: nanoid(),
    documentId: id,
    parentId: commentId,
    authorId: userId,
    text: body.data.text,
  }).returning();

  res.status(201).json(await enrichComment(reply));
});

export default router;
