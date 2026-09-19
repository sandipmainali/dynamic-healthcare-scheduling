CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');
CREATE TYPE "InvitationRole" AS ENUM ('ADMIN', 'RECEPTIONIST', 'DOCTOR', 'SUPERADMIN');

CREATE TABLE "invitations" (
  "id" UUID NOT NULL,
  "email" VARCHAR(320) NOT NULL,
  "role" "InvitationRole" NOT NULL,
  "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "revoked_at" TIMESTAMPTZ(6),
  "accepted_at" TIMESTAMPTZ(6),
  "last_sent_at" TIMESTAMPTZ(6),
  "idempotency_key" UUID NOT NULL,
  "invited_by_id" UUID NOT NULL,
  "accepted_user_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "invitations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "invitations_accepted_user_id_key" UNIQUE ("accepted_user_id"),
  CONSTRAINT "invitations_email_role_idempotency_key_key" UNIQUE ("email", "role", "idempotency_key"),
  CONSTRAINT "invitations_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "invitations_accepted_user_id_fkey" FOREIGN KEY ("accepted_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "invitations_email_status_idx" ON "invitations"("email", "status");
CREATE INDEX "invitations_expires_at_idx" ON "invitations"("expires_at");
