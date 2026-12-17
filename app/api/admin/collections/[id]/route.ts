import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireAdminSession } from "@/lib/auth";
import { deleteFileFromDrive, isDriveConfigured } from "@/lib/google-drive";
import {
  deleteFileFromSupabase,
  isSupabaseConfigured,
} from "@/lib/supabase-storage";
import { prisma } from "@/lib/prisma";
import { collectionItemSchema } from "@/lib/collection-item-schema";

export const runtime = "nodejs";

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
    const parsed = collectionItemSchema.parse(await request.json());
    const existingItem = await prisma.collectionItem.findUnique({
      where: { id },
    });
    if (!existingItem) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const category = await prisma.category.findUnique({
      where: { id: parsed.categoryId },
    });
    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const item = await prisma.collectionItem.update({
      where: { id },
      data: {
        name: parsed.name,
        description: parsed.description || null,
        price:
          parsed.price !== undefined && parsed.price !== ""
            ? String(parsed.price)
            : null,
        categoryId: parsed.categoryId,
        instagramReelUrl: parsed.instagramReelUrl || null,
        tiktokReelUrl: parsed.tiktokReelUrl || null,
        ...(parsed.imageFileId !== undefined
          ? {
              imageFileId: parsed.imageFileId,
              imageFileName: parsed.imageFileName ?? null,
            }
          : {}),
      },
      include: { category: true },
    });

    return NextResponse.json(item);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    console.error("[admin collections] update failed", error);
    return NextResponse.json(
      { error: "Failed to update collection item" },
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
    const item = await prisma.collectionItem.findUnique({ where: { id } });
    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    await prisma.collectionItem.delete({ where: { id } });

    if (item.imageFileId && (isDriveConfigured() || isSupabaseConfigured())) {
      try {
        if (isSupabaseConfigured()) {
          await deleteFileFromSupabase(item.imageFileId);
        } else {
          await deleteFileFromDrive(item.imageFileId);
        }
      } catch {
        // Item deleted from DB; storage cleanup failure is non-fatal
      }
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete item" }, { status: 500 });
  }
}
