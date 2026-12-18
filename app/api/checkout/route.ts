import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSiteUrl } from "@/lib/seo";
import { BRANCH_DIRECTORY } from "@/lib/content/branches";
import { getShippingQuote, NIGERIAN_STATES } from "@/lib/shipping";

export const runtime = "nodejs";

const checkoutSchema = z.object({
  email: z.string().trim().email().max(254),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(25, "Phone number is too long")
    .regex(/^[+0-9().\-\s]+$/, "Enter a valid phone number"),
  delivery: z.discriminatedUnion("method", [
    z.object({
      method: z.literal("delivery"),
      shippingAddress: z.string().trim().min(5, "Enter a full shipping address").max(500),
      city: z.string().trim().min(1, "Enter your city").max(100),
      state: z.enum(NIGERIAN_STATES),
    }),
    z.object({
      method: z.literal("pickup"),
      pickupLocationId: z.string().min(1, "Select a pick-up location"),
    }),
  ]),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(50),
});

type FlutterwavePaymentResponse = {
  status?: string;
  data?: { link?: string };
};

export async function POST(request: Request) {
  const secretKey = process.env.FLW_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json(
      { error: "Online payment is not configured. Please contact the boutique." },
      { status: 503 },
    );
  }

  let parsed: z.infer<typeof checkoutSchema>;
  try {
    parsed = checkoutSchema.parse(await request.json());
  } catch (error) {
    const message =
      error instanceof z.ZodError
        ? error.issues[0]?.message ?? "Invalid checkout details"
        : "Invalid checkout details";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  let shippingAddress: string;
  let deliveryMethod: "delivery" | "pickup";
  let quote: ReturnType<typeof getShippingQuote>;
  if ("pickupLocationId" in parsed.delivery) {
    deliveryMethod = "pickup";
    const pickupLocationId = parsed.delivery.pickupLocationId;
    const databaseLocation = await prisma.branch.findUnique({
      where: { id: pickupLocationId },
    });
    const location =
      databaseLocation?.published
        ? databaseLocation
        : databaseLocation
          ? null
          : BRANCH_DIRECTORY.find(
              (branch) => branch.id === pickupLocationId,
            );
    if (!location) {
      return NextResponse.json(
        { error: "That pick-up location is no longer available." },
        { status: 400 },
      );
    }
    shippingAddress = `${location.name} — ${location.address}`;
    quote = getShippingQuote({ method: "pickup" });
  } else {
    deliveryMethod = "delivery";
    shippingAddress = `${parsed.delivery.shippingAddress}, ${parsed.delivery.city}, ${parsed.delivery.state}, Nigeria`;
    quote = getShippingQuote({
      method: "delivery",
      city: parsed.delivery.city,
      state: parsed.delivery.state,
    });
  }

  const quantities = new Map<string, number>();
  for (const item of parsed.items) {
    const quantity = (quantities.get(item.id) ?? 0) + item.quantity;
    if (quantity > 99) {
      return NextResponse.json(
        { error: "The maximum quantity per item is 99." },
        { status: 400 },
      );
    }
    quantities.set(item.id, quantity);
  }

  const products = await prisma.collectionItem.findMany({
    where: { id: { in: Array.from(quantities.keys()) }, published: true },
  });
  if (products.length !== quantities.size) {
    return NextResponse.json(
      { error: "One or more selected items are no longer available." },
      { status: 400 },
    );
  }

  const orderItems = products.map((product) => {
    const quantity = quantities.get(product.id);
    if (
      !product.price ||
      product.price.lessThanOrEqualTo(0) ||
      quantity === undefined
    ) {
      return null;
    }
    return {
      productId: product.id,
      productName: product.name,
      unitPrice: product.price,
      quantity,
      unitPriceMinor: product.price.mul(100).toNumber(),
    };
  });
  if (orderItems.some((item) => item === null)) {
    return NextResponse.json(
      { error: "One or more selected items do not have a payable price." },
      { status: 400 },
    );
  }

  const payableItems = orderItems.filter(
    (item): item is NonNullable<typeof item> => item !== null,
  );
  const itemsSubtotalMinor = payableItems.reduce(
    (total, item) => total + item.unitPriceMinor * item.quantity,
    0,
  );
  const shippingFeeMinor = quote.fee * 100;
  const amountMinor = itemsSubtotalMinor + shippingFeeMinor;
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    return NextResponse.json(
      { error: "The checkout total is invalid. Please contact the boutique." },
      { status: 400 },
    );
  }

  const txRef = `viv-${randomUUID()}`;
  const amount = new Prisma.Decimal(amountMinor).div(100);
  const order = await prisma.paymentOrder.create({
    data: {
      txRef,
      email: parsed.email,
      phone: parsed.phone,
      shippingAddress,
      deliveryMethod,
      shippingFee: new Prisma.Decimal(quote.fee),
      shippingEstimate: quote.estimate,
      amount,
      items: {
        create: payableItems.map(
          ({ unitPriceMinor: _unitPriceMinor, ...item }) => item,
        ),
      },
    },
  });

  let response: Response;
  try {
    response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref: txRef,
        amount: amount.toFixed(2),
        currency: "NGN",
        redirect_url: new URL("/api/checkout/callback", getSiteUrl()).toString(),
        customer: { email: parsed.email, phone_number: parsed.phone },
        customizations: {
          title: "VIV LA VIV",
          description: "Shop Viv La Viv Boutique",
          logo: new URL("/images/logo.jpeg", getSiteUrl()).toString(),
        },
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    await prisma.paymentOrder.update({
      where: { id: order.id },
      data: { status: "failed" },
    });
    console.error("[checkout] Flutterwave request failed", error);
    return NextResponse.json(
      { error: "Could not start payment. Please try again later." },
      { status: 502 },
    );
  }

  const result = (await response.json().catch(() => null)) as
    | FlutterwavePaymentResponse
    | null;
  if (!response.ok || result?.status !== "success" || !result.data?.link) {
    await prisma.paymentOrder.update({
      where: { id: order.id },
      data: { status: "failed" },
    });
    console.error("[checkout] Flutterwave rejected payment initialization", {
      status: response.status,
    });
    return NextResponse.json(
      {
        error:
          response.status === 401
            ? "Payment gateway authorization failed. The store must verify its Flutterwave secret key."
            : "Could not start payment. Please try again later.",
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ url: result.data.link });
}
