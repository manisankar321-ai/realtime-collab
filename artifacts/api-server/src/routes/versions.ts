import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { documentVersionsTable, documentsTable, usersTable, collaboratorsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { requireAuth, getUserFromClerkId } from "../lib/auth";
import { CreateVersionBody, CreateVersionParams, RestoreVersionParams } from "@workspace/api-zod";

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

router.get("/", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const id = req.params.id as string;
  if (!(await canAccess(id, userId))) { res.status(403).json({ error: "Forbidden" }); return; }

  const versions = await db.select({
    v: documentVersionsTable,
    createdByName: usersTable.displayName,
  })
    .from(documentVersionsTable)
    .innerJoin(usersTable, eq(documentVersionsTable.createdById, usersTable.id))
    .where(eq(documentVersionsTable.documentId, id))
    .orderBy(desc(documentVersionsTable.createdAt));

  res.json(versions.map(({ v, createdByName }) => ({
    id: v.id,
    documentId: v.documentId,
    label: v.label,
    content: v.content,
    createdAt: v.createdAt.toISOString(),
    createdByName,
    isAutoSave: v.isAutoSave,
  })));
});

router.post("/", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const id = req.params.id as string;
  const body = CreateVersionBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }
  if (!(await canAccess(id, userId))) { res.status(403).json({ error: "Forbidden" }); return; }

  const doc = await db.select().from(documentsTable).where(eq(documentsTable.id, id)).limit(1);
  if (doc.length === 0) { res.status(404).json({ error: "Document not found" }); return; }

  const user = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);

  const [version] = await db.insert(documentVersionsTable).values({
    id: nanoid(),
    documentId: id,
    label: body.data.label,
    content: doc[0].content,
    createdById: userId,
    isAutoSave: false,
  }).returning();

  res.status(201).json({
    id: version.id,
    documentId: version.documentId,
    label: version.label,
    content: version.content,
    createdAt: version.createdAt.toISOString(),
    createdByName: user[0]?.displayName ?? "Unknown",
    isAutoSave: version.isAutoSave,
  });
});

router.post("/:versionId/restore", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const id = req.params.id as string;
  const versionId = req.params.versionId as string;
  if (!(await canAccess(id, userId))) { res.status(403).json({ error: "Forbidden" }); return; }

  const versions = await db.select().from(documentVersionsTable).where(eq(documentVersionsTable.id, versionId)).limit(1);
  if (versions.length === 0) { res.status(404).json({ error: "Version not found" }); return; }

  const ownerRow = await db.select().from(documentsTable).where(eq(documentsTable.id, id)).limit(1);
  if (ownerRow.length === 0) { res.status(404).json({ error: "Document not found" }); return; }

  const ownerUser = await db.select().from(usersTable).where(eq(usersTable.id, ownerRow[0].ownerId)).limit(1);

  const [restored] = await db.update(documentsTable)
    .set({ content: versions[0].content, updatedAt: new Date() })
    .where(eq(documentsTable.id, id))
    .returning();

  res.json({
    id: restored.id,
    title: restored.title,
    content: restored.content,
    ownerId: restored.ownerId,
    ownerName: ownerUser[0]?.displayName ?? "Unknown",
    role: restored.ownerId === userId ? "owner" : "editor",
    isDeleted: restored.isDeleted,
    createdAt: restored.createdAt.toISOString(),
    updatedAt: restored.updatedAt.toISOString(),
    collaboratorCount: 0,
    commentCount: 0,
    activeEditors: null,
  });
});

export default router;
