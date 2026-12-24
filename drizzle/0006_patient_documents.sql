CREATE TABLE "patient_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"patient_id" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer NOT NULL,
	"checksum" text NOT NULL,
	"uploaded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ready_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_patient_pair" ON "workspace_patients" USING btree ("workspace_id","id");--> statement-breakpoint
DROP INDEX "workspace_patient_idx";--> statement-breakpoint
ALTER TABLE "patient_documents" ADD CONSTRAINT "document_workspace_patient_fk" FOREIGN KEY ("workspace_id","patient_id") REFERENCES "public"."workspace_patients"("workspace_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "patient_document_content" ON "patient_documents" USING btree ("patient_id","checksum");--> statement-breakpoint
CREATE INDEX "document_ready_idx" ON "patient_documents" USING btree ("ready_at","created_at");
