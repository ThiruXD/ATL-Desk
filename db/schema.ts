import { sql } from "drizzle-orm"
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core"

import { USER_ROLES } from "@/lib/rbac"

/**
 * Better Auth: Users table with RBAC role support.
 */
export const user = sqliteTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: integer("email_verified", { mode: "boolean" })
      .notNull()
      .default(false),
    image: text("image"),
    phone: text("phone"),
    linkedEntityId: text("linked_entity_id"),
    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),
    role: text("role", { enum: USER_ROLES })
      .notNull()
      .default("labour"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("user_role_idx").on(table.role),
    index("user_is_active_idx").on(table.isActive),
  ]
)

/**
 * Better Auth: Sessions table.
 */
export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("session_user_id_idx").on(table.userId),
    index("session_expires_at_idx").on(table.expiresAt),
  ]
)

/**
 * Better Auth: OAuth / credential accounts table.
 */
export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp_ms",
    }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp_ms",
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)]
)

/**
 * Better Auth: Email / token verification table.
 */
export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
)

/**
 * ERP Projects table — indexed on status, manager, and date columns.
 */
export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    clientName: text("client_name").notNull(),
    status: text("status", {
      enum: ["active", "on_hold", "completed", "archived"],
    })
      .notNull()
      .default("active"),
    budgetAmount: real("budget_amount").notNull().default(0),
    managerId: text("manager_id").references(() => user.id, {
      onDelete: "set null",
    }),
    startDate: integer("start_date", { mode: "timestamp_ms" }),
    endDate: integer("end_date", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("projects_status_idx").on(table.status),
    index("projects_manager_id_idx").on(table.managerId),
    index("projects_created_at_idx").on(table.createdAt),
  ]
)

/**
 * Field / operational entries linked to projects and users.
 * Indexed on projectId, userId, entryDate, and category for fast dashboard filtering.
 */
export const fieldEntries = sqliteTable(
  "field_entries",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    category: text("category").notNull(),
    description: text("description").notNull(),
    quantity: real("quantity").notNull().default(1),
    unitCost: real("unit_cost").notNull().default(0),
    totalAmount: real("total_amount").notNull().default(0),
    entryDate: integer("entry_date", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("field_entries_project_id_idx").on(table.projectId),
    index("field_entries_user_id_idx").on(table.userId),
    index("field_entries_entry_date_idx").on(table.entryDate),
    index("field_entries_category_idx").on(table.category),
  ]
)

/**
 * Tracks CSV / XLSX / PDF exports backed up to Backblaze B2 before raw rows are cleared.
 */
export const exportArchives = sqliteTable(
  "export_archives",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    format: text("format", { enum: ["csv", "xlsx", "pdf"] }).notNull(),
    b2Key: text("b2_key").notNull(),
    rowCount: integer("row_count").notNull().default(0),
    rowsCleared: integer("rows_cleared", { mode: "boolean" })
      .notNull()
      .default(false),
    createdById: text("created_by_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("export_archives_project_id_idx").on(table.projectId),
    index("export_archives_created_at_idx").on(table.createdAt),
    index("export_archives_format_idx").on(table.format),
  ]
)

/**
 * Settings: Brick manufacturing cost per brick by brick type.
 */
export const brickManufacturingCosts = sqliteTable(
  "brick_manufacturing_costs",
  {
    id: text("id").primaryKey(),
    brickType: text("brick_type").notNull().unique(),
    costPerBrick: real("cost_per_brick").notNull(),
    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),
    updatedById: text("updated_by_id"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("brick_mfg_costs_active_idx").on(table.isActive),
    index("brick_mfg_costs_updated_at_idx").on(table.updatedAt),
    index("brick_mfg_costs_updated_by_idx").on(table.updatedById),
  ]
)

/**
 * Settings: Labour delivery cost per brick by brick type.
 */
export const brickDeliveryCosts = sqliteTable(
  "brick_delivery_costs",
  {
    id: text("id").primaryKey(),
    brickType: text("brick_type").notNull().unique(),
    costPerBrick: real("cost_per_brick").notNull(),
    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),
    updatedById: text("updated_by_id"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("brick_delivery_costs_active_idx").on(table.isActive),
    index("brick_delivery_costs_updated_at_idx").on(table.updatedAt),
    index("brick_delivery_costs_updated_by_idx").on(table.updatedById),
  ]
)

/**
 * Settings: Labour day-wage cost per day by labour role/category.
 */
export const labourDayWages = sqliteTable(
  "labour_day_wages",
  {
    id: text("id").primaryKey(),
    labourRole: text("labour_role").notNull().unique(),
    costPerDay: real("cost_per_day").notNull(),
    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),
    updatedById: text("updated_by_id"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("labour_day_wages_active_idx").on(table.isActive),
    index("labour_day_wages_updated_at_idx").on(table.updatedAt),
    index("labour_day_wages_updated_by_idx").on(table.updatedById),
  ]
)
