CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guest_name" text,
	"checkin_date" date,
	"checkout_date" date,
	"name" text DEFAULT 'New Chat' NOT NULL,
	"type" text DEFAULT 'translation' NOT NULL,
	"language" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guests" (
	"guest_name" text NOT NULL,
	"checkin_date" date NOT NULL,
	"checkout_date" date NOT NULL,
	"from" text,
	"trait" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guests_guest_name_checkin_date_checkout_date_pk" PRIMARY KEY("guest_name","checkin_date","checkout_date")
);
--> statement-breakpoint
CREATE TABLE "lunch_orders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"guest_name" text NOT NULL,
	"date" text,
	"dish" text NOT NULL,
	"num_people" integer,
	"status" text DEFAULT 'confirmed',
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "market_tours" (
	"id" uuid PRIMARY KEY NOT NULL,
	"market_name" text NOT NULL,
	"date" text,
	"time" text,
	"num_guests" integer,
	"status" text DEFAULT 'confirmed',
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" uuid NOT NULL,
	"sequence_index" integer NOT NULL,
	"speaker" text NOT NULL,
	"display_text" text NOT NULL,
	"language" text,
	"timestamp" timestamp with time zone NOT NULL,
	"speech" jsonb,
	"tool_name" text,
	"arguments" jsonb,
	"status" text,
	"result" jsonb,
	"parent_message_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"embedding" vector(1536)
);
--> statement-breakpoint
CREATE TABLE "notes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"guest_id" text,
	"category" text,
	"content" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"task" text NOT NULL,
	"time" text,
	"channel" text DEFAULT 'popup',
	"status" text DEFAULT 'active',
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" uuid PRIMARY KEY NOT NULL,
	"guest_name" text NOT NULL,
	"room_type" text NOT NULL,
	"check_in" text,
	"check_out" text,
	"status" text DEFAULT 'confirmed',
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tour_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"tour_session_id" text,
	"type" text,
	"content" text NOT NULL,
	"guest_id" text,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tour_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"tour_template_id" text,
	"tour_name" text NOT NULL,
	"current_stop" text DEFAULT 'welcome',
	"num_guests" integer,
	"language" text DEFAULT 'en',
	"status" text DEFAULT 'active',
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"messages" jsonb DEFAULT '[]'::jsonb,
	"notes" jsonb DEFAULT '[]'::jsonb
);
--> statement-breakpoint
CREATE TABLE "tour_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"stops" jsonb DEFAULT '[]'::jsonb
);
--> statement-breakpoint
CREATE TABLE "tours" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tour_name" text NOT NULL,
	"date" text,
	"time" text,
	"num_guests" integer,
	"status" text DEFAULT 'pending',
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;