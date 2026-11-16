-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('LOGIN', 'ENROLL');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "otp_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "otp_mobile" TEXT,
ADD COLUMN     "otp_mobile_verified_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "otp_challenges" (
    "id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "purpose" "OtpPurpose" NOT NULL,
    "mobile" TEXT NOT NULL,
    "code_hash" TEXT,
    "code_expires_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "send_count" INTEGER NOT NULL DEFAULT 0,
    "last_sent_at" TIMESTAMP(3),
    "ip" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "otp_challenges_user_id_purpose_idx" ON "otp_challenges"("user_id", "purpose");

-- CreateIndex
CREATE INDEX "otp_challenges_expires_at_idx" ON "otp_challenges"("expires_at");

-- AddForeignKey
ALTER TABLE "otp_challenges" ADD CONSTRAINT "otp_challenges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Hand-written rules Prisma cannot express. Keep them when regenerating.
-- ---------------------------------------------------------------------------

-- OTP can't be switched on without a number to send it to.
ALTER TABLE "users" ADD CONSTRAINT "users_otp_enabled_needs_mobile_check" CHECK (NOT "otp_enabled" OR "otp_mobile" IS NOT NULL);

-- Philippine mobile numbers in E.164 form.
ALTER TABLE "users" ADD CONSTRAINT "users_otp_mobile_format_check" CHECK ("otp_mobile" IS NULL OR "otp_mobile" ~ '^\+639[0-9]{9}$');
ALTER TABLE "otp_challenges" ADD CONSTRAINT "otp_challenges_mobile_format_check" CHECK ("mobile" ~ '^\+639[0-9]{9}$');
ALTER TABLE "otp_challenges" ADD CONSTRAINT "otp_challenges_attempts_check" CHECK ("attempts" >= 0 AND "send_count" >= 0);
