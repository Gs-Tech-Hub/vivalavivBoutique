"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getInstagramReelEmbedUrl, getTikTokEmbedUrl } from "@/lib/utils";

type Category = {
  id: string;
  name: string;
};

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
};

export default function CollectionForm({
  categories,
  item,
  onCancel,
  onComplete,
}: {
  categories: Category[];
  item?: CollectionItem;
  onCancel?: () => void;
  onComplete?: () => void;
}) {
  const router = useRouter();
  const fieldPrefix = item ? `edit-${item.id}` : "new-item";
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [price, setPrice] = useState(item?.price ?? "");
  const [instagramReelUrl, setInstagramReelUrl] = useState(
    item?.instagramReelUrl ?? "",
  );
  const [tiktokReelUrl, setTiktokReelUrl] = useState(item?.tiktokReelUrl ?? "");
  const [categoryId, setCategoryId] = useState(
    item?.categoryId ?? categories[0]?.id ?? "",
  );
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const instagramEmbedUrl = getInstagramReelEmbedUrl(instagramReelUrl);
  const tiktokEmbedUrl = getTikTokEmbedUrl(tiktokReelUrl);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");

    let imageFileId: string | undefined;
    let imageFileName: string | undefined;

    if (image) {
      const formData = new FormData();
      formData.append("file", image);

      let uploadResponse: Response;
      try {
        uploadResponse = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
        });
      } catch (fetchError) {
        console.error("[client upload] fetch failed", fetchError);
        setError(
          fetchError instanceof Error
            ? `Upload fetch failed: ${fetchError.message}`
            : "Upload fetch failed",
        );
        setLoading(false);
        return;
      }

      if (!uploadResponse.ok) {
        let data: { error?: string } | null = null;
        try {
          data = await uploadResponse.json();
        } catch (parseError) {
          console.error("[client upload] invalid JSON response", parseError);
        }

        console.error("[client upload] server error", {
          status: uploadResponse.status,
          statusText: uploadResponse.statusText,
          body: data,
        });

        setError(data?.error ?? `Failed to upload image (${uploadResponse.status})`);
        setLoading(false);
        return;
      }

      const uploadData = await uploadResponse.json();
      imageFileId = uploadData.fileId;
      imageFileName = uploadData.fileName;
    }

    let response: Response;
    try {
      response = await fetch(
        item ? `/api/admin/collections/${item.id}` : "/api/admin/collections",
        {
          method: item ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            description: description || undefined,
            price,
            categoryId,
            imageFileId,
            imageFileName,
            instagramReelUrl: instagramReelUrl || undefined,
            tiktokReelUrl: tiktokReelUrl || undefined,
          }),
        },
      );
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? `Save failed: ${fetchError.message}`
          : "Save failed. Please try again.",
      );
      setLoading(false);
      return;
    }

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(
        data?.error ??
          `Failed to ${item ? "update" : "create"} collection item`,
      );
      setLoading(false);
      return;
    }

    if (!item) {
      setName("");
      setDescription("");
      setPrice("");
      setInstagramReelUrl("");
      setTiktokReelUrl("");
      setCategoryId(categories[0]?.id ?? "");
      setImage(null);
    }
    setLoading(false);
    router.refresh();
    onComplete?.();
  }

  if (categories.length === 0) {
    return (
      <p className="card-luxury border-brand-secondary/30 bg-brand-secondary/5 p-6 text-brand-charcoal">
        Create at least one category before adding collection items.{" "}
        <Link href="/admin/categories" className="text-brand-primary underline">
          Go to Categories
        </Link>
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="card-luxury p-6">
      <h2 className="font-heading text-lg font-light uppercase tracking-wider text-brand-charcoal">
        {item ? `Edit ${item.name}` : "Add Collection Item"}
      </h2>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor={`${fieldPrefix}-name`} className="mb-1 block text-sm text-brand-muted">
            Name
          </label>
          <input
            id={`${fieldPrefix}-name`}
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="form-input w-full"
            required
          />
        </div>
        <div>
          <label htmlFor={`${fieldPrefix}-category`} className="mb-1 block text-sm text-brand-muted">
            Category
          </label>
          <select
            id={`${fieldPrefix}-category`}
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className="form-select w-full"
            required
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${fieldPrefix}-price`} className="mb-1 block text-sm text-brand-muted">
            Price (optional)
          </label>
          <input
            id={`${fieldPrefix}-price`}
            type="number"
            step="0.01"
            min="0"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            className="form-input w-full"
            placeholder="99.00"
          />
        </div>
        <div>
          <label htmlFor={`${fieldPrefix}-image`} className="mb-1 block text-sm text-brand-muted">
            {item ? "Replace image (optional)" : "Image"}
          </label>
          {item?.imageFileName && (
            <p className="mb-2 truncate text-xs text-brand-muted">
              Current image: {item.imageFileName}
            </p>
          )}
          <input
            id={`${fieldPrefix}-image`}
            type="file"
            accept="image/*"
            onChange={(event) => setImage(event.target.files?.[0] ?? null)}
            className="form-input w-full"
          />
        </div>
        <div
          className={
            item
              ? "rounded-lg border border-brand-secondary bg-brand-secondary/5 p-3"
              : ""
          }
        >
          <label
            htmlFor={`${fieldPrefix}-instagram`}
            className="mb-1 block text-sm text-brand-charcoal"
          >
            Instagram post or Reel URL (optional)
          </label>
          {item?.instagramReelUrl && (
            <a
              href={item.instagramReelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-2 block break-all text-xs text-brand-primary underline"
            >
              Current Instagram link
            </a>
          )}
          <input
            id={`${fieldPrefix}-instagram`}
            type="url"
            value={instagramReelUrl}
            onChange={(event) => setInstagramReelUrl(event.target.value)}
            className={`form-input w-full ${
              item ? "border-brand-secondary bg-white focus:ring-2 focus:ring-brand-secondary/30" : ""
            }`}
            placeholder="https://www.instagram.com/p/... or /reel/..."
          />
          {instagramEmbedUrl && (
            <div className="mt-3 overflow-hidden rounded-lg border border-brand-border bg-white">
              <iframe
                src={instagramEmbedUrl}
                title="Instagram post preview"
                className="h-80 w-full border-0"
                loading="lazy"
                allowFullScreen
              />
            </div>
          )}
        </div>
        <div
          className={
            item
              ? "rounded-lg border border-brand-secondary bg-brand-secondary/5 p-3"
              : ""
          }
        >
          <label htmlFor={`${fieldPrefix}-tiktok`} className="mb-1 block text-sm text-brand-charcoal">
            TikTok Reel URL (optional)
          </label>
          {item?.tiktokReelUrl && (
            <a
              href={item.tiktokReelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-2 block break-all text-xs text-brand-primary underline"
            >
              Current TikTok link
            </a>
          )}
          <input
            id={`${fieldPrefix}-tiktok`}
            type="url"
            value={tiktokReelUrl}
            onChange={(event) => setTiktokReelUrl(event.target.value)}
            className={`form-input w-full ${
              item ? "border-brand-secondary bg-white focus:ring-2 focus:ring-brand-secondary/30" : ""
            }`}
            placeholder="https://www.tiktok.com/@.../video/..."
          />
          {tiktokEmbedUrl && (
            <div className="mt-3 overflow-hidden rounded-lg border border-brand-border bg-white">
              <iframe
                src={tiktokEmbedUrl}
                title="TikTok video preview"
                className="h-80 w-full border-0"
                loading="lazy"
                allow="encrypted-media; fullscreen"
                allowFullScreen
              />
            </div>
          )}
        </div>
        <div className="md:col-span-2">
          <label htmlFor={`${fieldPrefix}-description`} className="mb-1 block text-sm text-brand-muted">
            Description
          </label>
          <textarea
            id={`${fieldPrefix}-description`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="form-textarea w-full"
            rows={3}
          />
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-brand-primary">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="btn btn-primary mt-4 disabled:opacity-50"
      >
        {loading
          ? item
            ? "Saving..."
            : "Adding..."
          : item
            ? "Save Changes"
            : "Add Item"}
      </button>
      {item && onCancel && (
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="ml-3 text-sm text-brand-muted underline disabled:opacity-50"
        >
          Cancel
        </button>
      )}
    </form>
  );
}
