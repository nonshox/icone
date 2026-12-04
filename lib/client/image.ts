"use client";

/**
 * Client-side image optimization for phone uploads.
 *
 * Barbers mostly upload from phones: camera photos can be large, slow on mobile
 * data, and unnecessary for profile/portfolio display. We resize and compress in
 * the browser before sending to /api/uploads. The server still validates type,
 * signature, and size as the real security boundary.
 */

export type ImagePurpose = "avatar" | "logo" | "cover" | "portfolio" | "service";

type OptimizeOptions = {
  purpose: ImagePurpose;
  maxBytes?: number;
};

const LIMITS: Record<ImagePurpose, { maxDimension: number; quality: number }> = {
  avatar: { maxDimension: 800, quality: 0.82 },
  logo: { maxDimension: 800, quality: 0.84 },
  cover: { maxDimension: 1600, quality: 0.82 },
  portfolio: { maxDimension: 1600, quality: 0.82 },
  service: { maxDimension: 1200, quality: 0.82 },
};

const OUTPUT_TYPE = "image/webp";
const FALLBACK_TYPE = "image/jpeg";

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image_load_failed"));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function replaceExtension(name: string, ext: string): string {
  const base = name.replace(/\.[^.]+$/, "").trim() || "image";
  return `${base}.${ext}`;
}

/** Resize/compress an image file for upload. Falls back to original on failure. */
export async function optimizeImageFile(
  file: File,
  { purpose, maxBytes = 4_500_000 }: OptimizeOptions,
): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  // GIF/SVG are not portfolio photo formats; leave them for server validation.
  if (file.type === "image/gif" || file.type === "image/svg+xml") return file;

  try {
    const img = await loadImage(file);
    const { maxDimension, quality } = LIMITS[purpose];
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) return file;

    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    let type = OUTPUT_TYPE;
    let blob = await canvasToBlob(canvas, type, quality);
    if (!blob) {
      type = FALLBACK_TYPE;
      blob = await canvasToBlob(canvas, type, quality);
    }
    if (!blob) return file;

    // If compression made it bigger (rare small PNG), keep original when valid.
    if (blob.size >= file.size && file.size <= maxBytes) return file;

    let currentQuality = quality;
    while (blob.size > maxBytes && currentQuality > 0.5) {
      currentQuality -= 0.08;
      const next = await canvasToBlob(canvas, type, currentQuality);
      if (!next) break;
      blob = next;
    }

    const ext = type === "image/webp" ? "webp" : "jpg";
    return new File([blob], replaceExtension(file.name, ext), {
      type,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
