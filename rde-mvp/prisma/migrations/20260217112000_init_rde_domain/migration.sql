-- Create enums
CREATE TYPE "parameter_type" AS ENUM ('performance', 'stoppage');
CREATE TYPE "template_status" AS ENUM ('active', 'retired');
CREATE TYPE "project_parameter_status" AS ENUM ('active', 'disabled');
CREATE TYPE "submission_status" AS ENUM ('draft', 'submitted', 'locked');
CREATE TYPE "period_type" AS ENUM ('weekly', 'monthly');

-- Create table: programs
CREATE TABLE "programs" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programs_pkey" PRIMARY KEY ("id")
);

-- Create table: projects
CREATE TABLE "projects" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- Create table: program_projects
CREATE TABLE "program_projects" (
    "program_id" INTEGER NOT NULL,
    "project_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "program_projects_pkey" PRIMARY KEY ("program_id", "project_id")
);

-- Create table: parameter_templates
CREATE TABLE "parameter_templates" (
    "id" SERIAL NOT NULL,
    "program_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "description" TEXT,
    "parameter_type" "parameter_type" NOT NULL,
    "status" "template_status" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "parameter_templates_pkey" PRIMARY KEY ("id")
);

-- Create table: project_parameters
CREATE TABLE "project_parameters" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "template_id" INTEGER NOT NULL,
    "status" "project_parameter_status" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_parameters_pkey" PRIMARY KEY ("id")
);

-- Create table: periods
CREATE TABLE "periods" (
    "id" SERIAL NOT NULL,
    "program_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "period_type" "period_type" NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "periods_pkey" PRIMARY KEY ("id")
);

-- Create table: period_submissions
CREATE TABLE "period_submissions" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "period_id" INTEGER NOT NULL,
    "status" "submission_status" NOT NULL DEFAULT 'draft',
    "submitted_at" TIMESTAMP(3),
    "locked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "period_submissions_pkey" PRIMARY KEY ("id")
);

-- Create table: submission_parameter_values
CREATE TABLE "submission_parameter_values" (
    "id" SERIAL NOT NULL,
    "submission_id" INTEGER NOT NULL,
    "project_parameter_id" INTEGER NOT NULL,
    "planned_value" DOUBLE PRECISION,
    "actual_value" DOUBLE PRECISION,
    "executed_qty" DOUBLE PRECISION,
    "remaining_qty" DOUBLE PRECISION,
    "percent_complete" DOUBLE PRECISION,
    "crew_count" INTEGER,
    "stoppage_count" INTEGER,
    "downtime_hours_total" DOUBLE PRECISION,
    "is_applicable" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "submission_parameter_values_pkey" PRIMARY KEY ("id")
);

-- Unique indexes
CREATE UNIQUE INDEX "programs_code_key" ON "programs"("code");
CREATE UNIQUE INDEX "projects_code_key" ON "projects"("code");
CREATE UNIQUE INDEX "parameter_templates_program_id_key_key" ON "parameter_templates"("program_id", "key");
CREATE UNIQUE INDEX "project_parameters_project_id_template_id_key" ON "project_parameters"("project_id", "template_id");
CREATE UNIQUE INDEX "periods_program_id_name_key" ON "periods"("program_id", "name");
CREATE UNIQUE INDEX "period_submissions_project_id_period_id_key" ON "period_submissions"("project_id", "period_id");
CREATE UNIQUE INDEX "submission_parameter_values_submission_id_project_parameter_id_key" ON "submission_parameter_values"("submission_id", "project_parameter_id");

-- Foreign keys
ALTER TABLE "program_projects"
  ADD CONSTRAINT "program_projects_program_id_fkey"
  FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_projects"
  ADD CONSTRAINT "program_projects_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "parameter_templates"
  ADD CONSTRAINT "parameter_templates_program_id_fkey"
  FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_parameters"
  ADD CONSTRAINT "project_parameters_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_parameters"
  ADD CONSTRAINT "project_parameters_template_id_fkey"
  FOREIGN KEY ("template_id") REFERENCES "parameter_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "periods"
  ADD CONSTRAINT "periods_program_id_fkey"
  FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "period_submissions"
  ADD CONSTRAINT "period_submissions_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "period_submissions"
  ADD CONSTRAINT "period_submissions_period_id_fkey"
  FOREIGN KEY ("period_id") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "submission_parameter_values"
  ADD CONSTRAINT "submission_parameter_values_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "period_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "submission_parameter_values"
  ADD CONSTRAINT "submission_parameter_values_project_parameter_id_fkey"
  FOREIGN KEY ("project_parameter_id") REFERENCES "project_parameters"("id") ON DELETE CASCADE ON UPDATE CASCADE;
