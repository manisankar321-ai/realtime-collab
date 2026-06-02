import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { collaboratorsTable, usersTable, documentsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { nanoid } from "nanoid";
import { requireAuth, getUserFromClerkId } from "../lib/auth";
import {
  ListCollaboratorsParams,
  InviteCollaboratorBody,
  InviteCollaboratorParams,
  UpdateCollaboratorRoleParams,
  UpdateCollaboratorRoleBody,
  RemoveCollaboratorParams,
} from "@workspace/api-zod";

const router = Router({ mergeParams: true });

async function getUserId(clerkId: string) {
  const user = await getUserFromClerkId(clerkId);
  return user?.id ?? null;
}

router.get("/", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const id = req.params.id as string;
  const collabs = await db.select({
    userId: collaboratorsTable.userId,
    role: collaboratorsTable.role,
    joinedAt: collaboratorsTable.joinedAt,
    email: usersTable.email,
    displayName: usersTable.displayName,
    avatarUrl: usersTable.avatarUrl,
  })
    .from(collaboratorsTable)
    .innerJoin(usersTable, eq(collaboratorsTable.userId, usersTable.id))
    .where(eq(collaboratorsTable.documentId, id));

  res.json(collabs.map(c => ({
    userId: c.userId,
    email: c.email,
    displayName: c.displayName,
    avatarUrl: c.avatarUrl,
    role: c.role,
    joinedAt: c.joinedAt.toISOString(),
  })));
});

router.post("/", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const userId = await getUserId(clerkId);
  if (!userId) { res.status(404).json({ error: "User not found" }); return; }

  const id = req.params.id as string;
  const body = InviteCollaboratorBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  // Verify requester owns doc
  const docs = await db.select().from(documentsTable).where(and(eq(documentsTable.id, id), eq(documentsTable.ownerId, userId))).limit(1);
  if (docs.length === 0) { res.status(403).json({ error: "Only owner can invite" }); return; }

  // Find invited user by email
  const invitee = await db.select().from(usersTable).where(eq(usersTable.email, body.data.email)).limit(1);
  if (invitee.length === 0) { res.status(404).json({ error: "User not found" }); return; }

  const existing = await db.select().from(collaboratorsTable)
    .where(and(eq(collaboratorsTable.documentId, id), eq(collaboratorsTable.userId, invitee[0].id))).limit(1);
  
  if (existing.length > 0) {
    const [updated] = await db.update(collaboratorsTable)
      .set({ role: body.data.role as any })
      .where(and(eq(collaboratorsTable.documentId, id), eq(collaboratorsTable.userId, invitee[0].id)))
      .returning();
    res.status(201).json({ userId: invitee[0].id, email: invitee[0].email, displayName: invitee[0].displayName, avatarUrl: invitee[0].avatarUrl, role: updated.role, joinedAt: updated.joinedAt.toISOString() });
    return;
  }

  const [collab] = await db.insert(collaboratorsTable).values({
    documentId: id,
    userId: invitee[0].id,
    role: body.data.role as any,
  }).returning();

  res.status(201).json({ userId: invitee[0].id, email: invitee[0].email, displayName: invitee[0].displayName, avatarUrl: invitee[0].avatarUrl, role: collab.role, joinedAt: collab.joinedAt.toISOString() });
});

router.patch("/:userId", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const currentUserId = await getUserId(clerkId);
  if (!currentUserId) { res.status(404).json({ error: "User not found" }); return; }

  const id = req.params.id as string;
  const targetUserId = req.params.userId as string;
  const body = UpdateCollaboratorRoleBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const docs = await db.select().from(documentsTable).where(and(eq(documentsTable.id, id), eq(documentsTable.ownerId, currentUserId))).limit(1);
  if (docs.length === 0) { res.status(403).json({ error: "Only owner can change roles" }); return; }

  const [updated] = await db.update(collaboratorsTable)
    .set({ role: body.data.role as any })
    .where(and(eq(collaboratorsTable.documentId, id), eq(collaboratorsTable.userId, targetUserId)))
    .returning();

  if (!updated) { res.status(404).json({ error: "Collaborator not found" }); return; }

  const user = await db.select().from(usersTable).where(eq(usersTable.id, targetUserId)).limit(1);
  res.json({ userId: targetUserId, email: user[0]?.email ?? "", displayName: user[0]?.displayName ?? "", avatarUrl: user[0]?.avatarUrl, role: updated.role, joinedAt: updated.joinedAt.toISOString() });
});

router.delete("/:userId", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const currentUserId = await getUserId(clerkId);
  if (!currentUserId) { res.status(404).json({ error: "User not found" }); return; }

  const id = req.params.id as string;
  const targetUserId = req.params.userId as string;

  const docs = await db.select().from(documentsTable).where(and(eq(documentsTable.id, id), eq(documentsTable.ownerId, currentUserId))).limit(1);
  if (docs.length === 0) { res.status(403).json({ error: "Only owner can remove collaborators" }); return; }

  await db.delete(collaboratorsTable).where(and(eq(collaboratorsTable.documentId, id), eq(collaboratorsTable.userId, targetUserId)));
  res.status(204).send();
});

export default router;
