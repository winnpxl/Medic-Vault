CREATE TABLE "patient_connections" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"patient_id" text NOT NULL,
	"chart_version" integer NOT NULL,
	"email" text NOT NULL,
	"invited_by" text NOT NULL,
	"patient_uid" text,
	"status" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "patient_connections" ADD CONSTRAINT "connection_workspace_patient_fk" FOREIGN KEY ("workspace_id","patient_id") REFERENCES "public"."workspace_patients"("workspace_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "connection_chart" ON "patient_connections" USING btree ("workspace_id","patient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "connection_email" ON "patient_connections" USING btree ("email","workspace_id");--> statement-breakpoint
CREATE UNIQUE INDEX "connection_subject" ON "patient_connections" USING btree ("patient_uid","workspace_id");