import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const updateOrderSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("delivered"), delivered: z.boolean() }),
  z.object({ action: z.literal("archived"), archived: z.boolean() }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  try {
    const parsed = updateOrderSchema.parse(await request.json());
    const order = await prisma.paymentOrder.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (parsed.action === "delivered" && parsed.delivered && order.status !== "successful") {
      return NextResponse.json(
        { error: "Only successfully paid orders can be marked delivered." },
        { status: 400 },
      );
    }

    const updatedOrder = await prisma.paymentOrder.update({
      where: { id },
      data:
        parsed.action === "delivered"
          ? { deliveredAt: parsed.delivered ? new Date() : null }
          : { archivedAt: parsed.archived ? new Date() : null },
      select: { id: true, deliveredAt: true, archivedAt: true },
    });

    return NextResponse.json(updatedOrder);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    console.error("[admin orders] update failed", error);
    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  try {
    await prisma.paymentOrder.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[admin orders] delete failed", error);
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Failed to delete order" },
      { status: 500 },
    );
  }
}
