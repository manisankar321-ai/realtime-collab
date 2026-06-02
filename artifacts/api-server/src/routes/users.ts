import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, getOrCreateUser } from "../lib/auth";
import { UpdateMeBody } from "@workspace/api-zod";

const router = Router();

router.get("/me", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  
  const users = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId)).limit(1);
  if (users.length === 0) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const u = users[0];
  res.json({ id: u.id, email: u.email, displayName: u.displayName, avatarUrl: u.avatarUrl, createdAt: u.createdAt.toISOString() });
});

router.patch("/me", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  
  const parsed = UpdateMeBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const users = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId)).limit(1);
  if (users.length === 0) { res.status(404).json({ error: "User not found" }); return; }

  const [updated] = await db.update(usersTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(usersTable.clerkId, clerkId))
    .returning();
  res.json({ id: updated.id, email: updated.email, displayName: updated.displayName, avatarUrl: updated.avatarUrl, createdAt: updated.createdAt.toISOString() });
});

// JIT user provisioning endpoint called by the frontend after sign-in
router.post("/sync", requireAuth, async (req, res): Promise<void> => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) { res.status(401).json({ error: "Unauthorized" }); return; }
  
  const { email, displayName, avatarUrl } = req.body;
  const user = await getOrCreateUser(clerkId, email ?? "", displayName ?? "", avatarUrl);
  res.json({ id: user.id, email: user.email, displayName: user.displayName, avatarUrl: user.avatarUrl, createdAt: user.createdAt.toISOString() });
});

export default router;
