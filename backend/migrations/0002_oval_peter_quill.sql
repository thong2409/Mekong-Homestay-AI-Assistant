CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "content_masked" text;
--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "content_hash" text;
--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "customer_id" uuid REFERENCES "public"."customers"("id") ON DELETE SET NULL;
--> statement-breakpoint
CREATE TABLE "memory_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"customer_id" uuid,
	"related_entity_type" text,
	"related_entity_id" text,
	"type" text NOT NULL,
	"topic" text,
	"content" text NOT NULL,
	"embedding" vector(384),
	"source_message_ids" jsonb DEFAULT '[]'::jsonb,
	"start_time" timestamp with time zone,
	"end_time" timestamp with time zone,
	"importance_score" real,
	"confidence" real,
	"status" text DEFAULT 'unknown',
	"due_at" timestamp with time zone,
	"resolved_at" timestamp with time zone,
	"resolved_by" text,
	"embedding_model" text,
	"content_hash" text,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rag_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"query_text_masked" text,
	"query_hash" text,
	"filters" jsonb DEFAULT '{}'::jsonb,
	"returned_memory_ids" jsonb DEFAULT '[]'::jsonb,
	"source_message_ids" jsonb DEFAULT '[]'::jsonb,
	"route" jsonb DEFAULT '{}'::jsonb,
	"intent" text,
	"sensitive_flag" boolean DEFAULT false,
	"latency_ms" integer,
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "memory_records" ADD CONSTRAINT "memory_records_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memory_records" ADD CONSTRAINT "memory_records_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "idx_memory_records_customer_id" ON "memory_records"("customer_id");
--> statement-breakpoint
CREATE INDEX "idx_memory_records_conversation_id" ON "memory_records"("conversation_id");
--> statement-breakpoint
CREATE INDEX "idx_memory_records_type" ON "memory_records"("type");
--> statement-breakpoint
CREATE INDEX "idx_memory_records_status" ON "memory_records"("status");
--> statement-breakpoint
CREATE INDEX "idx_memory_records_entity" ON "memory_records"("related_entity_type", "related_entity_id");
--> statement-breakpoint
CREATE INDEX "idx_memory_records_start_time" ON "memory_records"("start_time");
--> statement-breakpoint
CREATE INDEX "idx_rag_audit_logs_timestamp" ON "rag_audit_logs"("timestamp");
--> statement-breakpoint
CREATE INDEX "idx_rag_audit_logs_intent" ON "rag_audit_logs"("intent");