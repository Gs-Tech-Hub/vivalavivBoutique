"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatPrice, getImageUrl } from "@/lib/utils";
import CollectionForm from "@/components/admin/collection-form";

type CollectionItem = {
  id: string;
  name: string;
  description: string | null;
  price: string | null;
  imageFileId: string | null;
  imageFileName: string | null;
  instagramReelUrl: string | null;
  tiktokReelUrl: string | null;
  categoryId: string;
  category: { name: string };
};

type Category = {
  id: string;
  name: string;
};

export default function CollectionList({
  items,
  categories,
  initialEditingId,
}: {
  items: CollectionItem[];
  categories: Category[];
  initialEditingId?: string;
}) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(
    initialEditingId ?? null,
  );
  const [error, setError] = useState("");
  const editingItemRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editingId) {
      editingItemRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [editingId]);

  async function handleDelete(id: string) {
    if (!confirm("Delete this collection item?")) return;

    setDeletingId(id);
    setError("");

    const response = await fetch(`/api/admin/collections/${id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const data = await response.json();
      setError(data.error ?? "Failed to delete item");
      setDeletingId(null);
      return;
    }

    setDeletingId(null);
    router.refresh();
  }

  if (items.length === 0) {
    return (
      <p className="card-luxury p-6 text-brand-muted">
        No collection items yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-brand-primary">{error}</p>}
      {items.map((item) => {
        const imageUrl = getImageUrl(item.imageFileId);

        return (
          <div
            key={item.id}
            ref={editingId === item.id ? editingItemRef : null}
            className={`space-y-3 rounded-xl transition duration-300 ${
              editingId === item.id
                ? "bg-brand-secondary/10 ring-2 ring-brand-secondary ring-offset-2"
                : ""
            }`}
          >
            <div
              className={`card-luxury flex items-center gap-4 border p-4 transition duration-300 ${
                editingId === item.id
                  ? "border-brand-secondary bg-brand-secondary/10 shadow-luxury"
                  : "border-transparent"
              }`}
            >
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-brand-marble">
                {imageUrl ? (
                  <Image src={imageUrl} alt={item.name} fill className="object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-brand-muted">
                    —
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-brand-charcoal">{item.name}</p>
                <p className="text-xs text-brand-muted">
                  {item.category.name}
                  {formatPrice(item.price) ? ` · ${formatPrice(item.price)}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEditingId((currentId) =>
                    currentId === item.id ? null : item.id,
                  )
                }
                className={`text-sm font-medium transition ${
                  editingId === item.id
                    ? "text-brand-primary"
                    : "text-brand-secondary hover:text-brand-charcoal"
                }`}
              >
                {editingId === item.id ? "Close" : "Edit"}
              </button>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                disabled={deletingId === item.id}
                className="text-sm text-brand-primary transition hover:text-red-800 disabled:opacity-50"
              >
                {deletingId === item.id ? "Deleting..." : "Delete"}
              </button>
            </div>
            {editingId === item.id && (
              <>
                <p className="px-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-primary">
                  Editing this item: {item.name}
                </p>
                <CollectionForm
                  key={item.id}
                  categories={categories}
                  item={item}
                  onCancel={() => setEditingId(null)}
                  onComplete={() => setEditingId(null)}
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
