ALTER TABLE "workspace_patients" DROP CONSTRAINT "workspace_patients_workspace_id_unique";--> statement-breakpoint
ALTER TABLE "memberships" ADD COLUMN "record_access" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_patients" ADD COLUMN "personal_key" text;--> statement-breakpoint
ALTER TABLE "workspace_patients" ADD CONSTRAINT "workspace_patients_personal_key_unique" UNIQUE("personal_key");
--> statement-breakpoint
UPDATE workspace_patients SET personal_key = workspace_id WHERE workspace_id IN (SELECT id FROM workspaces WHERE kind = 'personal');
