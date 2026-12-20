ALTER TABLE "users" DROP COLUMN "name";
--> statement-breakpoint
CREATE TYPE "public"."department" AS ENUM('general_affairs', 'parliamentary_legal', 'budget_oversight');
--> statement-breakpoint
CREATE TYPE "public"."employee_type" AS ENUM('pns', 'pppk', 'non_asn');
--> statement-breakpoint
CREATE TYPE "public"."gender" AS ENUM('male', 'female');
--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'employee');
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"slug" text NOT NULL,
	"gender" "gender" NOT NULL,
	"nip" text,
	"employee_type" "employee_type" DEFAULT 'pns' NOT NULL,
	"department" "department",
	"position" text,
	"phone" text,
	"avatar_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp,
	CONSTRAINT "user_profiles_user_id_unique" UNIQUE("user_id")
);

--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_email_unique";
--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "username" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_hash" text NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "role" "user_role" DEFAULT 'employee' NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "last_login_at" timestamp;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "deleted_at" timestamp;
--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "user_profiles_slug_active_idx" ON "user_profiles" USING btree (lower("slug")) WHERE "user_profiles"."deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "user_profiles_nip_active_idx" ON "user_profiles" USING btree ("nip") WHERE "user_profiles"."deleted_at" IS NULL AND "user_profiles"."nip" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX "user_profiles_department_idx" ON "user_profiles" USING btree ("department");
--> statement-breakpoint
CREATE INDEX "user_profiles_employee_type_idx" ON "user_profiles" USING btree ("employee_type");
--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_active_idx" ON "users" USING btree (lower("username")) WHERE "users"."deleted_at" IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_active_idx" ON "users" USING btree (lower("email")) WHERE "users"."deleted_at" IS NULL AND "users"."email" IS NOT NULL;
