import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSiteUrl } from "@/lib/seo";

export const runtime = "nodejs";

type FlutterwaveVerificationResponse = {
  status?: string;
  data?: {
    status?: string;
    tx_ref?: string;
    amount?: number;
    currency?: string;
  };
};

function resultRedirect(txRef: string | null, status?: string) {
  const url = new URL("/checkout/result", getSiteUrl());
  if (txRef) url.searchParams.set("tx_ref", txRef);
  if (status) url.searchParams.set("status", status);
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const txRef = params.get("tx_ref");
  const transactionId = params.get("transaction_id");
  if (!txRef || !transactionId) {
    const status = params.get("status") === "cancelled" ? "cancelled" : "unverified";
    return resultRedirect(txRef, status);
  }

  const order = await prisma.paymentOrder.findUnique({ where: { txRef } });
  if (!order) {
    return resultRedirect(null, "unverified");
  }

  const secretKey = process.env.FLW_SECRET_KEY;
  if (!secretKey) {
    console.error("[checkout] FLW_SECRET_KEY is not configured for verification");
    return resultRedirect(txRef, "unverified");
  }

  let response: Response;
  try {
    response = await fetch(
      `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
        signal: AbortSignal.timeout(15000),
      },
    );
  } catch (error) {
    console.error("[checkout] Flutterwave verification request failed", error);
    return resultRedirect(txRef, "unverified");
  }

  const result = (await response.json().catch(() => null)) as
    | FlutterwaveVerificationResponse
    | null;
  const verified = result?.data;
  const amountMinor =
    verified && Number.isFinite(verified.amount)
      ? Math.round(Number(verified.amount) * 100)
      : null;
  const expectedAmountMinor = Math.round(Number(order.amount) * 100);

  if (
    !response.ok ||
    result?.status !== "success" ||
    verified?.tx_ref !== order.txRef ||
    verified.currency !== order.currency ||
    amountMinor !== expectedAmountMinor
  ) {
    console.warn("[checkout] Flutterwave verification did not match the order", {
      txRef,
      status: response.status,
    });
    return resultRedirect(txRef, "unverified");
  }

  if (verified.status === "successful") {
    await prisma.paymentOrder.updateMany({
      where: { id: order.id, status: "pending" },
      data: {
        status: "successful",
        flutterwaveTransactionId: transactionId,
      },
    });
    return resultRedirect(txRef, "verified");
  }

  await prisma.paymentOrder.updateMany({
    where: { id: order.id, status: "pending" },
    data: { status: "failed" },
  });
  return resultRedirect(txRef, "verified");
}
