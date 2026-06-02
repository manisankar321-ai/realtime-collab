import { pgTable, text, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { documentsTable } from "./documents";
import { usersTable } from "./users";

export const commentsTable = pgTable("comments", {
  id: text("id").primaryKey(),
  documentId: text("document_id")
    .notNull()
    .references(() => documentsTable.id, { onDelete: "cascade" }),
  parentId: text("parent_id"),
  authorId: text("author_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  isResolved: boolean("is_resolved").default(false).notNull(),
  selectionStart: integer("selection_start"),
  selectionEnd: integer("selection_end"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type Comment = typeof commentsTable.$inferSelect;
export type InsertComment = typeof commentsTable.$inferInsert;
