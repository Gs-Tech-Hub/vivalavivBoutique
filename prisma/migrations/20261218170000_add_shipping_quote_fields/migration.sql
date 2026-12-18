ALTER TABLE "PaymentOrder"
ADD COLUMN "deliveryMethod" TEXT NOT NULL DEFAULT 'delivery',
ADD COLUMN "shippingFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "shippingEstimate" TEXT;
