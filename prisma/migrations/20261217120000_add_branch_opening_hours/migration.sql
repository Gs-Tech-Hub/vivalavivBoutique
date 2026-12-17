ALTER TABLE "Branch"
ADD COLUMN IF NOT EXISTS "openingHours" TEXT NOT NULL DEFAULT 'Mon–Sat 9am–8pm; Sunday 11am–8pm';
