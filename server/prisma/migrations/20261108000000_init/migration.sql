-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'MEMBER');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'LOCKED', 'DISABLED');

-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('MALE', 'FEMALE');

-- CreateEnum
CREATE TYPE "AddressType" AS ENUM ('LOCAL_HOME', 'LOCAL_MAILING', 'FOREIGN_HOME', 'FOREIGN_MAILING');

-- CreateEnum
CREATE TYPE "FundType" AS ENUM ('MONTHLY', 'SE_VM', 'FLEXI_FUND', 'MPF', 'PENSION_BOOSTER');

-- CreateEnum
CREATE TYPE "ContributionStatus" AS ENUM ('POSTED', 'VOIDED');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "member_id" INTEGER,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "must_change_password" BOOLEAN NOT NULL DEFAULT true,
    "password_changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_login_at" TIMESTAMP(3),
    "last_login_channel" TEXT,
    "failed_attempts" INTEGER NOT NULL DEFAULT 0,
    "created_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "ip" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "members" (
    "id" SERIAL NOT NULL,
    "member_no" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "middle_name" TEXT,
    "suffix" TEXT,
    "sex" "Sex" NOT NULL,
    "birth_date" DATE,
    "id_status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "document_compliance" TEXT,
    "membership_status" TEXT,
    "membership_type" TEXT,
    "prior_registrant" BOOLEAN NOT NULL DEFAULT false,
    "id_issued_on" DATE,
    "claim_flag_status" TEXT,
    "transferred_to_no" TEXT,
    "coverage_status_change" TEXT,
    "loan_disqualified_on" DATE,
    "withdrawal_reason" TEXT,
    "record_location" TEXT,
    "created_by" INTEGER,
    "updated_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member_addresses" (
    "id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "type" "AddressType" NOT NULL,
    "street" TEXT,
    "barangay" TEXT,
    "city" TEXT,
    "province" TEXT,
    "zip" TEXT,
    "country" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "member_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member_contacts" (
    "member_id" INTEGER NOT NULL,
    "landline" TEXT,
    "mobile" TEXT,
    "email" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "member_contacts_pkey" PRIMARY KEY ("member_id")
);

-- CreateTable
CREATE TABLE "member_id_cards" (
    "member_id" INTEGER NOT NULL,
    "capture_site" TEXT,
    "capture_date" DATE,
    "card_serial" TEXT,
    "card_type" TEXT,
    "crn" TEXT,
    "transaction_status" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "member_id_cards_pkey" PRIMARY KEY ("member_id")
);

-- CreateTable
CREATE TABLE "employers" (
    "id" SERIAL NOT NULL,
    "employer_no" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coverage_history" (
    "id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "employer_id" INTEGER NOT NULL,
    "effectivity_date" DATE NOT NULL,
    "reporting_date" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coverage_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contributions" (
    "id" SERIAL NOT NULL,
    "member_id" INTEGER NOT NULL,
    "fund_type" "FundType" NOT NULL,
    "period_year" INTEGER NOT NULL,
    "period_month" INTEGER NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "employer_id" INTEGER,
    "status" "ContributionStatus" NOT NULL DEFAULT 'POSTED',
    "encoded_by" INTEGER NOT NULL,
    "encoded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "voided_at" TIMESTAMP(3),
    "void_reason" TEXT,

    CONSTRAINT "contributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "actor_user_id" INTEGER,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "ip" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_member_id_key" ON "users"("member_id");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "members_member_no_key" ON "members"("member_no");

-- CreateIndex
CREATE INDEX "members_last_name_first_name_idx" ON "members"("last_name", "first_name");

-- CreateIndex
CREATE UNIQUE INDEX "member_addresses_member_id_type_key" ON "member_addresses"("member_id", "type");

-- CreateIndex
CREATE UNIQUE INDEX "employers_employer_no_key" ON "employers"("employer_no");

-- CreateIndex
CREATE INDEX "coverage_history_member_id_reporting_date_idx" ON "coverage_history"("member_id", "reporting_date");

-- CreateIndex
CREATE INDEX "contributions_member_id_fund_type_status_idx" ON "contributions"("member_id", "fund_type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "contributions_member_id_fund_type_period_year_period_month_key" ON "contributions"("member_id", "fund_type", "period_year", "period_month");

-- CreateIndex
CREATE INDEX "audit_logs_entity_entity_id_idx" ON "audit_logs"("entity", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "members" ADD CONSTRAINT "members_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "members" ADD CONSTRAINT "members_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_addresses" ADD CONSTRAINT "member_addresses_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_contacts" ADD CONSTRAINT "member_contacts_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_id_cards" ADD CONSTRAINT "member_id_cards_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coverage_history" ADD CONSTRAINT "coverage_history_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coverage_history" ADD CONSTRAINT "coverage_history_employer_id_fkey" FOREIGN KEY ("employer_id") REFERENCES "employers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_employer_id_fkey" FOREIGN KEY ("employer_id") REFERENCES "employers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_encoded_by_fkey" FOREIGN KEY ("encoded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Hand-written rules Prisma cannot express. Keep them when regenerating.
-- ---------------------------------------------------------------------------

-- A MEMBER account must point at a member record; an ADMIN account must not.
ALTER TABLE "users" ADD CONSTRAINT "users_role_member_check"
  CHECK (("role" = 'MEMBER' AND "member_id" IS NOT NULL) OR ("role" = 'ADMIN' AND "member_id" IS NULL));

ALTER TABLE "users" ADD CONSTRAINT "users_failed_attempts_check" CHECK ("failed_attempts" >= 0);

-- Contribution periods and amounts.
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_period_month_check" CHECK ("period_month" BETWEEN 1 AND 12);
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_period_year_check" CHECK ("period_year" BETWEEN 1950 AND 2100);
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_amount_check" CHECK ("amount" >= 0);

-- A voided contribution must say when and why; a posted one must not carry void data.
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_void_check"
  CHECK (("status" = 'POSTED' AND "voided_at" IS NULL AND "void_reason" IS NULL)
      OR ("status" = 'VOIDED' AND "voided_at" IS NOT NULL AND length(trim("void_reason")) > 0));

-- Coverage is reported on or after it takes effect.
ALTER TABLE "coverage_history" ADD CONSTRAINT "coverage_history_dates_check" CHECK ("reporting_date" >= "effectivity_date");

-- The audit log is append-only. Users are disabled, never deleted, so the actor FK never needs to change.
CREATE FUNCTION "audit_logs_block_change"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_logs_no_update_delete"
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION "audit_logs_block_change"();
