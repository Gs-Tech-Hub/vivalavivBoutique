export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function formatPrice(price: number | string | null | undefined) {
  if (price === null || price === undefined || price === "") {
    return null;
  }

  const amount = typeof price === "string" ? Number(price) : price;
  if (Number.isNaN(amount)) {
    return null;
  }

  // Keep fractional naira prices visible instead of rounding them.
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function getCollectionDescription(
  description: string | null | undefined,
  categoryName: string,
) {
  const normalizedDescription = description?.trim();
  if (
    !normalizedDescription ||
    normalizedDescription.toLowerCase() ===
      `${categoryName} instagram collection reference`.toLowerCase()
  ) {
    return null;
  }

  return normalizedDescription;
}

export function getImageUrl(fileId?: string | null) {
  if (!fileId) return null;

  if (
    fileId.startsWith("/") ||
    fileId.startsWith("http://") ||
    fileId.startsWith("https://") ||
    fileId.startsWith("data:")
  ) {
    return fileId;
  }

  if (fileId.startsWith("images/")) {
    return `/${fileId}`;
  }

  // If Supabase public storage is configured, prefer the direct public URL
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseBucket = process.env.NEXT_PUBLIC_SUPABASE_BUCKET;
  if (supabaseUrl && supabaseBucket) {
    const base = supabaseUrl.replace(/\/$/, "");
    return `${base}/storage/v1/object/public/${supabaseBucket}/${fileId}`;
  }

  return `/api/images/${fileId}`;
}

export function getInstagramReelEmbedUrl(url?: string | null) {
  if (!url) return null;

  try {
    const parsed = new URL(url);
    if (
      parsed.protocol !== "https:" ||
      !["instagram.com", "www.instagram.com"].includes(parsed.hostname)
    ) {
      return null;
    }

    const match = parsed.pathname.match(/^\/(reels?|p)\/([^/]+)/i);
    if (!match) return null;

    const path = match[1].toLowerCase() === "p" ? "p" : "reel";
    return `https://www.instagram.com/${path}/${match[2]}/embed`;
  } catch {
    return null;
  }
}

export function getTikTokEmbedUrl(url?: string | null) {
  if (!url) return null;

  try {
    const parsed = new URL(url);
    if (
      parsed.protocol !== "https:" ||
      !["tiktok.com", "www.tiktok.com"].includes(parsed.hostname)
    ) {
      return null;
    }

    const match = parsed.pathname.match(/\/video\/(\d+)/i);
    return match ? `https://www.tiktok.com/player/v1/${match[1]}` : null;
  } catch {
    return null;
  }
}
