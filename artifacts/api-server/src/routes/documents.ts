import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { documentsTable, collaboratorsTable, usersTable, commentsTable } from "@workspace/db";
import { eq, and, or, sql, ilike, count } from "drizzle-orm";
import { nanoid } from "nanoid";
import { requireAuth, getUserFromClerkId } from "../lib/auth";
import {
  CreateDocumentBody,
  UpdateDocumentBody,
  UpdateDocumentParams,
  DeleteDocumentParams,
  RestoreDocumentParams,
  GetDocumentParams,
} from "@workspace/api-zod";

const router = Router();

async function getUserId(clerkId: string): Promise<string | null> {
  const user = await getUserFromClerkId(clerkId);
  return user?.id ?? null;
}

async function enrichDocument(doc: typeof documentsTable.$inferSelect, userId: string) {
  const collabs = await db.select({ count: count() }).from(collaboratorsTable)
    .where(eq(collaboratorsTable.documentId, doc.id));
  const commentCount = await db.select({ count: count() }).from(commentsTable)
    .where(and(eq(commentsTable.documentId, doc.id)));
  
  const ownerRow = await db.select().from(usersTable).where(eq(usersTable.id, doc.ownerId)).limit(1);
  const ownerName = ownerRow[0]?.displayName ?? "Unknown";

  const isOwner = doc.ownerId === userId;
  let role: string = "viewer";
  if (isOwner) {
    role = "owner";
  } else {
    const collab = await db.select().from(collaboratorsTable)
      .where(and(eq(collaboratorsTable.documentId, doc.id), eq(collaboratorsTable.userId, userId)))
      .limit(1);
    if (collab.length > 0) role = collab[0].role;
  }

  return {
    id: doc.id,
    title: doc.title,
    content: doc.content,
    ownerId: doc.ownerId,
    ownerName,
    role,
    isDeleted: doc.isDeleted,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    collaboratorCount: collabs[0]?.count ?? 0,
    commentCount: commentCount[0]?.count ?? 0,
    activeEditors: null,
  };
}

router.get("/summary", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const owned = await db.select().from(documentsTable)
    .where(and(eq(documentsTable.ownerId, userId), eq(documentsTable.isDeleted, false)));
  
  const sharedCollabs = await db.select({ documentId: collaboratorsTable.documentId }).from(collaboratorsTable)
    .where(eq(collaboratorsTable.userId, userId));
  
  const recent = owned.slice(0, 5);
  const enrichedRecent = await Promise.all(recent.map(d => enrichDocument(d, userId)));
  
  const totalComments = await db.select({ count: count() }).from(commentsTable);
  
  res.json({
    totalDocuments: owned.length + sharedCollabs.length,
    ownedDocuments: owned.length,
    sharedWithMe: sharedCollabs.length,
    recentDocuments: enrichedRecent,
    totalComments: totalComments[0]?.count ?? 0,
  });
});

router.get("/", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const search = req.query.search as string | undefined;
  const ownedOnly = req.query.owned === "true";

  let ownedDocs = await db.select().from(documentsTable)
    .where(and(eq(documentsTable.ownerId, userId), eq(documentsTable.isDeleted, false)));
  
  let sharedDocIds: string[] = [];
  if (!ownedOnly) {
    const collabs = await db.select({ documentId: collaboratorsTable.documentId }).from(collaboratorsTable)
      .where(eq(collaboratorsTable.userId, userId));
    sharedDocIds = collabs.map(c => c.documentId);
  }
  
  let sharedDocs: typeof ownedDocs = [];
  if (sharedDocIds.length > 0) {
    sharedDocs = await db.select().from(documentsTable)
      .where(and(
        sql`${documentsTable.id} = ANY(ARRAY[${sql.join(sharedDocIds.map(id => sql`${id}`), sql`, `)}]::text[])`,
        eq(documentsTable.isDeleted, false)
      ));
  }

  let allDocs = [...ownedDocs, ...sharedDocs];
  
  if (search) {
    const q = search.toLowerCase();
    allDocs = allDocs.filter(d => d.title.toLowerCase().includes(q) || d.content?.toLowerCase().includes(q));
  }

  const enriched = await Promise.all(allDocs.map(d => enrichDocument(d, userId)));
  res.json(enriched);
});

router.get("/:id", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const parsed = GetDocumentParams.safeParse(req.params);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const docs = await db.select().from(documentsTable).where(eq(documentsTable.id, parsed.data.id)).limit(1);
  if (docs.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  
  const doc = docs[0];
  const isOwner = doc.ownerId === userId;
  if (!isOwner) {
    const collab = await db.select().from(collaboratorsTable)
      .where(and(eq(collaboratorsTable.documentId, doc.id), eq(collaboratorsTable.userId, userId))).limit(1);
    if (collab.length === 0) { res.status(403).json({ error: "Forbidden" }); return; }
  }

  res.json(await enrichDocument(doc, userId));
});

router.post("/", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const parsed = CreateDocumentBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [doc] = await db.insert(documentsTable).values({
    id: nanoid(),
    title: parsed.data.title,
    content: parsed.data.content ?? null,
    ownerId: userId,
  }).returning();

  res.status(201).json(await enrichDocument(doc, userId));
});

router.patch("/:id", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const params = UpdateDocumentParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const body = UpdateDocumentBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const docs = await db.select().from(documentsTable).where(eq(documentsTable.id, params.data.id)).limit(1);
  if (docs.length === 0) { res.status(404).json({ error: "Not found" }); return; }

  const doc = docs[0];
  const isOwner = doc.ownerId === userId;
  if (!isOwner) {
    const collab = await db.select().from(collaboratorsTable)
      .where(and(eq(collaboratorsTable.documentId, doc.id), eq(collaboratorsTable.userId, userId))).limit(1);
    if (collab.length === 0 || collab[0].role === "viewer" || collab[0].role === "commenter") {
      res.status(403).json({ error: "Forbidden" }); return;
    }
  }

  const [updated] = await db.update(documentsTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(documentsTable.id, params.data.id))
    .returning();
  
  res.json(await enrichDocument(updated, userId));
});

router.delete("/:id", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const parsed = DeleteDocumentParams.safeParse(req.params);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const docs = await db.select().from(documentsTable).where(eq(documentsTable.id, parsed.data.id)).limit(1);
  if (docs.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  if (docs[0].ownerId !== userId) { res.status(403).json({ error: "Only owner can delete" }); return; }

  await db.update(documentsTable).set({ isDeleted: true }).where(eq(documentsTable.id, parsed.data.id));
  res.status(204).send();
});

router.post("/:id/restore", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const parsed = RestoreDocumentParams.safeParse(req.params);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const docs = await db.select().from(documentsTable).where(eq(documentsTable.id, parsed.data.id)).limit(1);
  if (docs.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  if (docs[0].ownerId !== userId) { res.status(403).json({ error: "Forbidden" }); return; }

  const [restored] = await db.update(documentsTable)
    .set({ isDeleted: false })
    .where(eq(documentsTable.id, parsed.data.id))
    .returning();
  
  res.json(await enrichDocument(restored, userId));
});

export default router;
