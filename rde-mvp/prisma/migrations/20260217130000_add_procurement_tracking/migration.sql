-- Create enums for procurement tracking
CREATE TYPE "procurement_item_status" AS ENUM ('active', 'closed');
CREATE TYPE "procurement_update_status" AS ENUM ('on_track', 'at_risk', 'delayed', 'delivered');
CREATE TYPE "expediting_status" AS ENUM ('not_started', 'in_progress', 'blocked', 'escalated', 'resolved');

-- Create table: procurement_items
CREATE TABLE "procurement_items" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "item_code" TEXT NOT NULL,
    "item_name" TEXT NOT NULL,
    "vendor_name" TEXT,
    "package_name" TEXT,
    "baseline_delivery_date" TIMESTAMP(3),
    "need_by_date" TIMESTAMP(3),
    "is_critical" BOOLEAN NOT NULL DEFAULT false,
    "status" "procurement_item_status" NOT NULL DEFAULT 'active',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "procurement_items_pkey" PRIMARY KEY ("id")
);

-- Create table: submission_procurement_updates
CREATE TABLE "submission_procurement_updates" (
    "id" SERIAL NOT NULL,
    "submission_id" INTEGER NOT NULL,
    "procurement_item_id" INTEGER NOT NULL,
    "forecast_delivery_date" TIMESTAMP(3),
    "status" "procurement_update_status" NOT NULL DEFAULT 'on_track',
    "expediting_status" "expediting_status" NOT NULL DEFAULT 'not_started',
    "open_issues_text" TEXT,
    "key_action_text" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "submission_procurement_updates_pkey" PRIMARY KEY ("id")
);

-- Unique indexes
CREATE UNIQUE INDEX "procurement_items_project_id_item_code_key" ON "procurement_items"("project_id", "item_code");
CREATE UNIQUE INDEX "submission_procurement_updates_submission_id_procurement_item_id_key" ON "submission_procurement_updates"("submission_id", "procurement_item_id");

-- Foreign keys
ALTER TABLE "procurement_items"
  ADD CONSTRAINT "procurement_items_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "submission_procurement_updates"
  ADD CONSTRAINT "submission_procurement_updates_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "period_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "submission_procurement_updates"
  ADD CONSTRAINT "submission_procurement_updates_procurement_item_id_fkey"
  FOREIGN KEY ("procurement_item_id") REFERENCES "procurement_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
