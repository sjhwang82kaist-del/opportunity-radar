import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const opportunities = sqliteTable("opportunities", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const sources = sqliteTable("sources", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const proposals = sqliteTable("proposals", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const runs = sqliteTable("runs", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const settings = sqliteTable("settings", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const revisions = sqliteTable("revisions", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const deliveries = sqliteTable("deliveries", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const students = sqliteTable("students", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const papers = sqliteTable("papers", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const preparations = sqliteTable("preparations", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const assignments = sqliteTable("assignments", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const mailItems = sqliteTable("mail_items", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
export const corporateCoverage = sqliteTable("corporate_coverage", { id: text("id").primaryKey(), data: text("data").notNull(), updatedAt: text("updated_at").notNull() });
