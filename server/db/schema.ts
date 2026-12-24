import { foreignKey, bigserial, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

// Phase 0: same shape as the old SQLite tables. Phase 1 adds organizations and
// scopes every table by organization_id (see notes/PRODUCT_ROADMAP.md).

export const patients = pgTable(
  "patients",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    age: integer("age").notNull(),
    status: text("status").notNull(),
    files: integer("files").notNull().default(0),
    department: text("department").notNull(),
    lastUpdated: text("last_updated").notNull(),
  },
  (t) => [
    index("idx_patients_department").on(t.department),
    index("idx_patients_status").on(t.status),
    index("idx_patients_name").on(t.name),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorUid: text("actor_uid").notNull(),
    actorEmail: text("actor_email"),
    actorRole: text("actor_role").notNull(),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_audit_actor_uid").on(t.actorUid),
    index("idx_audit_action").on(t.action),
    index("idx_audit_created_at").on(t.createdAt),
  ],
);

export type PatientRecord = typeof patients.$inferSelect;

// Application tenancy is independent of legacy demo patients and global roles.
export const workspaces = pgTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  ownerUid: text("owner_uid").notNull(),
  personalKey: text("personal_key").unique(),
  status: text("status").notNull().default("active"),
  details: jsonb("details").$type<Record<string, string>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const memberships = pgTable("memberships", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id),
  uid: text("uid").notNull(),
  role: text("role").notNull(),
  recordAccess: text("record_access").notNull().default("none"),
}, (t) => [index("membership_user_idx").on(t.uid), uniqueIndex("membership_workspace_user_unique").on(t.workspaceId, t.uid)]);
export const workspacePatients = pgTable("workspace_patients", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id),
  personalKey: text("personal_key").unique(),
  name: text("name").notNull(),
  age: integer("age").notNull(),
  status: text("status").notNull(),
  department: text("department").notNull().default(""),
  files: integer("files").notNull().default(0),
  lastUpdated: text("last_updated").notNull(),
  version: integer("version").notNull().default(1),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
}, (t) => [uniqueIndex("workspace_patient_pair").on(t.workspaceId, t.id)]);

export const invitations = pgTable("invitations", {
  id: text("id").primaryKey(), workspaceId: text("workspace_id").notNull().references(() => workspaces.id),
  email: text("email").notNull(), role: text("role").notNull(), tokenHash: text("token_hash").notNull().unique(),
  status: text("status").notNull().default("pending"), invitedBy: text("invited_by").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const verificationReviews = pgTable("verification_reviews", {
  id: text("id").primaryKey(), workspaceId: text("workspace_id").notNull().references(() => workspaces.id),
  reviewerUid: text("reviewer_uid").notNull(), outcome: text("outcome").notNull(), reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const patientDocuments = pgTable("patient_documents", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  patientId: text("patient_id").notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  mime: text("mime").notNull(),
  bytes: integer("bytes").notNull(),
  checksum: text("checksum").notNull(),
  uploadedBy: text("uploaded_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  readyAt: timestamp("ready_at", { withTimezone: true }),
}, (t) => [
  foreignKey({
    name: "document_workspace_patient_fk",
    columns: [t.workspaceId, t.patientId],
    foreignColumns: [workspacePatients.workspaceId, workspacePatients.id],
  }),
  uniqueIndex("patient_document_content").on(t.patientId, t.checksum),
  index("document_ready_idx").on(t.readyAt, t.createdAt),
]);
