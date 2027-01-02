import { sql } from "drizzle-orm"
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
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
    dicebearUrl: text("dicebear_url"),
    phone: text("phone"),
    address: text("address"),
    joinedDate: text("joined_date"),
    aadharNumber: text("aadhar_number"),
    labourManagerId: text("labour_manager_id"),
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
    brickType: text("brick_type").notNull(),
    workType: text("work_type").notNull().default("Ground Floor"),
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
    uniqueIndex("brick_delivery_costs_type_work_uidx").on(
      table.brickType,
      table.workType
    ),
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

/**
 * Settings: Transport driver per-load payout rates by vehicle/load type (e.g. Tractor = 150).
 */
export const transportDriverRates = sqliteTable(
  "transport_driver_rates",
  {
    id: text("id").primaryKey(),
    vehicleType: text("vehicle_type").notNull().unique(),
    costPerLoad: real("cost_per_load").notNull(),
    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("transport_driver_rates_active_idx").on(table.isActive),
    index("transport_driver_rates_updated_at_idx").on(table.updatedAt),
  ]
)

// ---------------------------------------------------------------------------
// 1. Manufacturing Business
// ---------------------------------------------------------------------------

export const manufacturingTokens = sqliteTable(
  "manufacturing_tokens",
  {
    id: text("id").primaryKey(),
    workDate: text("work_date").notNull(),
    shift: text("shift").notNull().default("Day"),
    brickType: text("brick_type").notNull(),
    quantity: integer("quantity").notNull(),
    ratePerBrick: real("rate_per_brick").notNull(),
    totalAmount: real("total_amount").notNull(),
    cementBagsUsed: integer("cement_bags_used").notNull().default(0),
    labours: text("labours"),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("mfg_tokens_work_date_idx").on(table.workDate),
    index("mfg_tokens_brick_type_idx").on(table.brickType),
  ]
)

export const manufacturingDeliveries = sqliteTable(
  "manufacturing_deliveries",
  {
    id: text("id").primaryKey(),
    deliveryDate: text("delivery_date").notNull(),
    destination: text("destination").notNull(),
    brickType: text("brick_type").notNull(),
    deliveryWork: text("delivery_work"),
    quantity: integer("quantity").notNull(),
    ratePerBrick: real("rate_per_brick").notNull(),
    totalAmount: real("total_amount").notNull(),
    driver: text("driver"),
    vehicle: text("vehicle"),
    labours: text("labours"),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("mfg_deliveries_date_idx").on(table.deliveryDate),
    index("mfg_deliveries_brick_type_idx").on(table.brickType),
  ]
)

export const manufacturingLabourWorks = sqliteTable(
  "manufacturing_labour_works",
  {
    id: text("id").primaryKey(),
    workDate: text("work_date").notNull(),
    workerName: text("worker_name").notNull(),
    project: text("project"),
    labourRole: text("labour_role").notNull(),
    daysWorked: real("days_worked").notNull().default(1),
    ratePerDay: real("rate_per_day").notNull(),
    totalAmount: real("total_amount").notNull(),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("mfg_labour_work_date_idx").on(table.workDate),
    index("mfg_labour_role_idx").on(table.labourRole),
  ]
)

export const labourAttendance = sqliteTable(
  "labour_attendance",
  {
    id: text("id").primaryKey(),
    attendanceDate: text("attendance_date").notNull(),
    labourId: text("labour_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    labourName: text("labour_name").notNull(),
    shift: text("shift").notNull().default("Day"),
    status: text("status", {
      enum: ["present", "half_day", "absent"],
    })
      .notNull()
      .default("present"),
    tokenRef: text("token_ref"),
    markedById: text("marked_by_id"),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("labour_attendance_date_idx").on(table.attendanceDate),
    index("labour_attendance_labour_idx").on(table.labourId),
  ]
)

export const labourLedger = sqliteTable(
  "labour_ledger",
  {
    id: text("id").primaryKey(),
    entryDate: text("entry_date").notNull(),
    labourId: text("labour_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    labourName: text("labour_name").notNull(),
    entryType: text("entry_type", {
      enum: ["cash", "upi", "advance", "payout"],
    }).notNull(),
    amount: real("amount").notNull(),
    recordedById: text("recorded_by_id"),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("labour_ledger_date_idx").on(table.entryDate),
    index("labour_ledger_labour_idx").on(table.labourId),
  ]
)

// ---------------------------------------------------------------------------
// 2. Construction Business
// ---------------------------------------------------------------------------

export const constructionProjects = sqliteTable(
  "construction_projects",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    ownerName: text("owner_name").notNull(),
    ownerNumber: text("owner_number").notNull(),
    address: text("address").notNull(),
    gmapLocation: text("gmap_location"),
    roundTripKm: real("round_trip_km").notNull().default(0),
    status: text("status", {
      enum: ["active", "on_hold", "completed", "archived"],
    })
      .notNull()
      .default("active"),
    labourWagePerDay: real("labour_wage_per_day").notNull().default(0),
    bricklayingRatePerBrick: real("bricklaying_rate_per_brick")
      .notNull()
      .default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("construction_projects_status_idx").on(table.status),
    index("construction_projects_created_at_idx").on(table.createdAt),
  ]
)

export const projectBrickRequirements = sqliteTable(
  "project_brick_requirements",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => constructionProjects.id, { onDelete: "cascade" }),
    brickType: text("brick_type").notNull(),
    totalRequiredBricks: integer("total_required_bricks").notNull(),
    brickCost: real("brick_cost").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index("project_brick_req_project_id_idx").on(table.projectId)]
)

export const masonBricklayingTokens = sqliteTable(
  "mason_bricklaying_tokens",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => constructionProjects.id, { onDelete: "cascade" }),
    workDate: text("work_date").notNull(),
    masonName: text("mason_name").notNull(),
    floorSection: text("floor_section").notNull(),
    brickType: text("brick_type").notNull(),
    deliveryWork: text("delivery_work"),
    quantity: integer("quantity").notNull(),
    ratePerBrick: real("rate_per_brick").notNull(),
    totalAmount: real("total_amount").notNull(),
    approvalStatus: text("approval_status", {
      enum: ["pending", "approved", "rejected"],
    })
      .notNull()
      .default("pending"),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("mason_tokens_project_id_idx").on(table.projectId),
    index("mason_tokens_status_idx").on(table.approvalStatus),
    index("mason_tokens_work_date_idx").on(table.workDate),
  ]
)

// ---------------------------------------------------------------------------
// 3. Transport Business
// ---------------------------------------------------------------------------

export const graniteFactories = sqliteTable(
  "granite_factories",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    contactName: text("contact_name"),
    phone: text("phone"),
    address: text("address"),
    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index("granite_factories_active_idx").on(table.isActive)]
)

export const drivers = sqliteTable(
  "drivers",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone"),
    licenseNo: text("license_no"),
    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [index("drivers_active_idx").on(table.isActive)]
)

export const vehicles = sqliteTable(
  "vehicles",
  {
    id: text("id").primaryKey(),
    registrationNo: text("registration_no").notNull().unique(),
    vehicleType: text("vehicle_type").notNull(),
    averageMileage: real("average_mileage"),
    assignedDriverId: text("assigned_driver_id").references(() => drivers.id, {
      onDelete: "set null",
    }),
    isActive: integer("is_active", { mode: "boolean" })
      .notNull()
      .default(true),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("vehicles_type_idx").on(table.vehicleType),
    index("vehicles_driver_idx").on(table.assignedDriverId),
  ]
)

export const transportLoads = sqliteTable(
  "transport_loads",
  {
    id: text("id").primaryKey(),
    loadDate: text("load_date").notNull(),
    loadType: text("load_type", {
      enum: ["slurry_haulage", "project_brick_delivery", "raw_material"],
    }).notNull(),
    graniteFactoryId: text("granite_factory_id").references(
      () => graniteFactories.id,
      { onDelete: "set null" }
    ),
    projectId: text("project_id").references(() => constructionProjects.id, {
      onDelete: "set null",
    }),
    driverId: text("driver_id").references(() => drivers.id, {
      onDelete: "set null",
    }),
    vehicleId: text("vehicle_id").references(() => vehicles.id, {
      onDelete: "set null",
    }),
    loadCount: integer("load_count").notNull().default(1),
    driverRatePerLoad: real("driver_rate_per_load").notNull().default(0),
    driverTotalPayout: real("driver_total_payout").notNull().default(0),
    brickType: text("brick_type"),
    brickQuantity: integer("brick_quantity"),
    materialName: text("material_name"),
    quantityTons: real("quantity_tons").default(0),
    quantityBags: integer("quantity_bags").default(0),
    settlementStatus: text("settlement_status", {
      enum: ["pending", "settled"],
    })
      .notNull()
      .default("pending"),
    notes: text("notes"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("transport_loads_date_idx").on(table.loadDate),
    index("transport_loads_type_idx").on(table.loadType),
    index("transport_loads_factory_idx").on(table.graniteFactoryId),
    index("transport_loads_project_idx").on(table.projectId),
    index("transport_loads_driver_idx").on(table.driverId),
    index("transport_loads_status_idx").on(table.settlementStatus),
  ]
)
