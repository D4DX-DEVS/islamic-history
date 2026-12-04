import { z } from "zod";

export const MEDIA_KIND_FILTERS = ["IMAGE", "AUDIO", "VIDEO"] as const;
export const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,audio/mpeg,audio/mp4,audio/ogg,audio/wav,video/mp4,video/webm";

// Metadata sent with an upload (multipart text fields) and by the edit form. Images additionally need credit + licence (FRD §9) and the
// uploader's acknowledgement of the "no images of Prophets, Sahaba or revered figures" rule. The server re-checks all of it.
export const mediaMetaSchema = z.object({
  captionMl: z.string().trim().min(1, "Caption (Malayalam) is required").max(500),
  captionEn: z.string().trim().min(1, "Caption (English) is required").max(500),
  credit: z.string().trim().max(300),
  licence: z.string().trim().max(300),
});
export type MediaMeta = z.infer<typeof mediaMetaSchema>;

export const uploadMetaSchema = mediaMetaSchema.extend({ acknowledged: z.boolean() });
export type UploadMeta = z.infer<typeof uploadMetaSchema>;

export const IMAGE_RULE = "Images of the Prophets, the Sahaba and other revered figures must not be used (FRD §9). Maps, calligraphy, places, artefacts and manuscripts are fine.";
export const COMPRESSION_NOTE = "Audio compression pending (needs ffmpeg, not installed): audio and video are stored as uploaded.";
