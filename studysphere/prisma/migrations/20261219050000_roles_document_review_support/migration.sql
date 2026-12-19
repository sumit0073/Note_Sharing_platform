-- Additive migration. Existing documents remain visible and are unverified.
ALTER TABLE "Note" ADD COLUMN "verifiedAt" TIMESTAMP(3);
ALTER TABLE "Note" ADD COLUMN "verifiedById" TEXT;
ALTER TABLE "Note" ADD COLUMN "revisionOfId" TEXT;
ALTER TABLE "Note" ADD CONSTRAINT "Note_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Note" ADD CONSTRAINT "Note_revisionOfId_fkey" FOREIGN KEY ("revisionOfId") REFERENCES "Note"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Note_revisionOfId_idx" ON "Note"("revisionOfId");

CREATE TABLE "SupportTicket" (
 "id" TEXT NOT NULL,
 "userId" TEXT NOT NULL,
 "subject" TEXT NOT NULL,
 "message" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'OPEN',
 "reply" TEXT,
 "resolvedById" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "SupportTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "SupportTicket_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "SupportTicket_userId_createdAt_idx" ON "SupportTicket"("userId","createdAt");
CREATE INDEX "SupportTicket_status_createdAt_idx" ON "SupportTicket"("status","createdAt");
