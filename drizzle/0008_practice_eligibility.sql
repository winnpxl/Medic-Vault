CREATE TABLE "clinical_assignments" (
	"workspace_id" text NOT NULL,
	"uid" text NOT NULL,
	"patient_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "professional_credentials" (
	"uid" text PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "memberships" ADD COLUMN "practice_status" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "clinical_assignments" ADD CONSTRAINT "assignment_member_fk" FOREIGN KEY ("workspace_id","uid") REFERENCES "public"."memberships"("workspace_id","uid") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_assignments" ADD CONSTRAINT "assignment_chart_fk" FOREIGN KEY ("workspace_id","patient_id") REFERENCES "public"."workspace_patients"("workspace_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assignment_member_chart" ON "clinical_assignments" USING btree ("workspace_id","uid","patient_id");