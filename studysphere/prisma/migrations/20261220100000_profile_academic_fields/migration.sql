-- Optional self-reported academic details. Existing profile records remain unchanged.
ALTER TABLE "User"
  ADD COLUMN "institution" TEXT,
  ADD COLUMN "program" TEXT,
  ADD COLUMN "designation" TEXT,
  ADD COLUMN "teachingExperience" TEXT;
