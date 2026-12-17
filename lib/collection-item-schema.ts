import { z } from "zod";
import { getInstagramReelEmbedUrl, getTikTokEmbedUrl } from "@/lib/utils";

const collectionItemPriceSchema = z
  .union([
    z
      .string()
      .trim()
      .refine(
        (value) =>
          value === "" ||
          (/^\d+(\.\d{1,2})?$/.test(value) &&
            Number.isFinite(Number(value))),
        "Enter a valid price",
      ),
    z.number().finite().nonnegative(),
  ])
  .optional();

export const collectionItemSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  description: z.string().trim().optional(),
  price: collectionItemPriceSchema,
  categoryId: z.string().min(1, "Category is required"),
  imageFileId: z.string().optional(),
  imageFileName: z.string().optional(),
  instagramReelUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (value) => !value || getInstagramReelEmbedUrl(value),
      "Enter a valid Instagram post or Reel URL",
    ),
  tiktokReelUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (value) => !value || getTikTokEmbedUrl(value),
      "Enter a valid TikTok video URL",
    ),
});
