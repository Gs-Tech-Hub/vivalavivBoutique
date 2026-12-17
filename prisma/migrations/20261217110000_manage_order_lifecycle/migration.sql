ALTER TABLE "PaymentOrder"
ADD COLUMN "deliveredAt" TIMESTAMP(3),
ADD COLUMN "archivedAt" TIMESTAMP(3);

UPDATE "PaymentOrderItem" AS order_item
SET "productId" = NULL
WHERE NOT EXISTS (
    SELECT 1
    FROM "CollectionItem" AS product
    WHERE product."id" = order_item."productId"
);

ALTER TABLE "PaymentOrderItem"
ALTER COLUMN "productId" DROP NOT NULL;

ALTER TABLE "PaymentOrderItem"
ADD CONSTRAINT "PaymentOrderItem_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "CollectionItem"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "PaymentOrder_status_archivedAt_createdAt_idx"
ON "PaymentOrder"("status", "archivedAt", "createdAt");
