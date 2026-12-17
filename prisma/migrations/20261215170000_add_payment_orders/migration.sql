CREATE TABLE "PaymentOrder" (
    "id" TEXT NOT NULL,
    "txRef" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "flutterwaveTransactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentOrder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentOrderItem" (
    "id" TEXT NOT NULL,
    "paymentOrderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "PaymentOrderItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PaymentOrder_txRef_key" ON "PaymentOrder"("txRef");
CREATE UNIQUE INDEX "PaymentOrder_flutterwaveTransactionId_key" ON "PaymentOrder"("flutterwaveTransactionId");
CREATE INDEX "PaymentOrderItem_paymentOrderId_idx" ON "PaymentOrderItem"("paymentOrderId");

ALTER TABLE "PaymentOrderItem"
ADD CONSTRAINT "PaymentOrderItem_paymentOrderId_fkey"
FOREIGN KEY ("paymentOrderId") REFERENCES "PaymentOrder"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
