type ImageUrlOptions = {
  width?: number;
  height?: number;
  quality?: number;
  /** Use original file view instead of Appwrite image preview. */
  original?: boolean;
};

function appwriteFileBase(value: string): string | null {
  const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT ?? "";
  const project = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID ?? "";
  const bucket = process.env.NEXT_PUBLIC_APPWRITE_BUCKET_ID ?? "";
  if (!endpoint || !project || !bucket) return null;
  return `${endpoint.replace(/\/$/, "")}/storage/buckets/${encodeURIComponent(bucket)}/files/${encodeURIComponent(value)}`;
}

/**
 * Resolve a stored image reference for display.
 *
 * Rows keep only the Appwrite file id. This helper is safe to import from a
 * client component: it uses only the public endpoint, project and bucket id.
 * Legacy absolute URLs pass through untouched so old data keeps rendering.
 */
export function imageUrl(value: string | null | undefined, options: ImageUrlOptions = {}): string {
  if (!value) return "";
  if (/^(https?:|data:|blob:)/i.test(value)) return value;

  const base = appwriteFileBase(value);
  const project = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID ?? "";
  if (!base || !project) return "";

  // Default to original /view for reliability (preview can fail on some plans/files).
  // Callers can opt into preview transforms when needed.
  if (options.original || (!options.width && !options.height && options.quality === undefined)) {
    return `${base}/view?project=${encodeURIComponent(project)}`;
  }

  const params = new URLSearchParams({
    project,
    output: "webp",
    quality: String(options.quality ?? 75),
  });
  if (options.width) params.set("width", String(Math.round(options.width)));
  if (options.height) params.set("height", String(Math.round(options.height)));
  return `${base}/preview?${params.toString()}`;
}

/** Original file URL (no resize). Useful for downloads/full-size open. */
export function imageViewUrl(value: string | null | undefined): string {
  return imageUrl(value, { original: true });
}

/** True when a value is a stored file id rather than an external URL. */
export function isStoredFile(value: string): boolean {
  return Boolean(value) && !/^(https?:|data:|blob:)/i.test(value);
}
