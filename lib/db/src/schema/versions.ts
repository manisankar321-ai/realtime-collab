import { pgTable, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { documentsTable } from "./documents";
import { usersTable } from "./users";

export const documentVersionsTable = pgTable("document_versions", {
  id: text("id").primaryKey(),
  documentId: text("document_id")
    .notNull()
    .references(() => documentsTable.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  content: text("content"),
  createdById: text("created_by_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  isAutoSave: boolean("is_auto_save").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type DocumentVersion = typeof documentVersionsTable.$inferSelect;
export type InsertDocumentVersion = typeof documentVersionsTable.$inferInsert;
