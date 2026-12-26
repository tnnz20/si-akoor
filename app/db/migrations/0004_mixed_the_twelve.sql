CREATE TYPE "public"."apel_attendance_status" AS ENUM('present', 'excused', 'sick', 'duty');--> statement-breakpoint
CREATE TYPE "public"."apel_session_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TYPE "public"."apel_transcript_status" AS ENUM('idle', 'processing', 'done', 'failed');--> statement-breakpoint
CREATE TABLE "apel_attendances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"apel_session_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "apel_attendance_status" NOT NULL,
	"reason" text,
	"updated_by" uuid,
	"created_at" bigint DEFAULT (floor(extract(epoch from now()) * 1000))::bigint NOT NULL,
	"updated_at" bigint DEFAULT (floor(extract(epoch from now()) * 1000))::bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "apel_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"apel_date" bigint NOT NULL,
	"status" "apel_session_status" DEFAULT 'draft' NOT NULL,
	"audio_key" text,
	"audio_name" text,
	"audio_mime_type" text,
	"audio_size" bigint,
	"transcript" text,
	"transcript_status" "apel_transcript_status" DEFAULT 'idle' NOT NULL,
	"transcript_error" text,
	"created_by" uuid,
	"created_at" bigint DEFAULT (floor(extract(epoch from now()) * 1000))::bigint NOT NULL,
	"updated_at" bigint DEFAULT (floor(extract(epoch from now()) * 1000))::bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "apel_attendances" ADD CONSTRAINT "apel_attendances_apel_session_id_apel_sessions_id_fk" FOREIGN KEY ("apel_session_id") REFERENCES "public"."apel_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "apel_attendances" ADD CONSTRAINT "apel_attendances_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "apel_attendances" ADD CONSTRAINT "apel_attendances_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "apel_sessions" ADD CONSTRAINT "apel_sessions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "apel_attendances_session_user_idx" ON "apel_attendances" USING btree ("apel_session_id","user_id");--> statement-breakpoint
CREATE INDEX "apel_attendances_user_id_idx" ON "apel_attendances" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "apel_attendances_status_idx" ON "apel_attendances" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "apel_sessions_apel_date_idx" ON "apel_sessions" USING btree ("apel_date");--> statement-breakpoint
CREATE INDEX "apel_sessions_status_date_idx" ON "apel_sessions" USING btree ("status","apel_date");--> statement-breakpoint
CREATE INDEX "apel_sessions_created_at_idx" ON "apel_sessions" USING btree ("created_at");