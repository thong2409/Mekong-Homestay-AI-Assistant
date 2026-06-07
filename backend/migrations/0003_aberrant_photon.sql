ALTER TABLE "memory_records" ADD COLUMN "parent_id" uuid;
--> statement-breakpoint
ALTER TABLE "memory_records" ADD CONSTRAINT "memory_records_parent_id_memory_records_id_fk"
  FOREIGN KEY ("parent_id") REFERENCES "public"."memory_records"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
--> statement-breakpoint
CREATE INDEX "idx_memory_records_parent_id" ON "memory_records"("parent_id");
--> statement-breakpoint
CREATE TABLE "rag_evaluations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "query_hash" text NOT NULL,
  "answer" text,
  "faithfulness" real,
  "relevance" real,
  "completeness" real,
  "overall_score" real,
  "hallucination_flags" jsonb DEFAULT '[]'::jsonb,
  "retrieved_parent_ids" jsonb DEFAULT '[]'::jsonb,
  "retrieved_child_ids" jsonb DEFAULT '[]'::jsonb,
  "intent" text,
  "latency_ms" integer,
  "timestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_rag_evaluations_timestamp" ON "rag_evaluations"("timestamp");
