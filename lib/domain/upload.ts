import "server-only";

import { AppwriteException, ID } from "node-appwrite";

import { adminStorage, bucketId } from "@/lib/appwrite/db";

/**
 * Image uploads.
 *
 * Everything is validated on the server: only raster images are accepted,
 * only within a fixed size, and the stored name is generated here so a
 * client can never choose a path or overwrite somebody else's file.
 */

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const ALLOWED: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

export type UploadResult = { ok: true; id: string; url: string } | { ok: false; message: string };

function storage() {
  return adminStorage();
}

function extension(type: string): string | null {
  return ALLOWED[type] ?? null;
}

/** Never trust the client's MIME label: inspect the file signature. */
async function hasImageSignature(file: File, ext: string): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (ext === "jpg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (ext === "png")
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const ascii = String.fromCharCode(...bytes.slice(0, 12));
  if (ext === "webp") return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
  if (ext === "avif") return ascii.slice(4, 12).startsWith("ftypavif");
  return false;
}

/** Public URL for a stored file, or "" for anything we do not recognise. */
export function fileUrl(
  name: string,
  options: { width?: number; height?: number; quality?: number; original?: boolean } = {},
): string {
  if (!name) return "";
  if (/^(https?:|data:|blob:)/.test(name)) return name;

  const env = process.env;
  const endpoint = env.NEXT_PUBLIC_APPWRITE_ENDPOINT ?? "";
  const project = env.NEXT_PUBLIC_APPWRITE_PROJECT_ID ?? "";
  const publicBucket = env.NEXT_PUBLIC_APPWRITE_BUCKET_ID ?? "";

  if (!endpoint || !project) return name;

  const base = `${endpoint.replace(/\/$/, "")}/storage/buckets/${encodeURIComponent(
    publicBucket || bucketId(),
  )}/files/${encodeURIComponent(name)}`;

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

/** Strip the URL back down to the stored file name, for deletes and reads. */
export function fileOf(url: string): string {
  if (!url) return "";
  const match = /\/files\/([^/?#]+)/.exec(url);
  return match ? decodeURIComponent(match[1]) : url;
}

/**
 * Store one image and hand back its public URL.
 *
 * The folder argument is a prefix only — it never becomes a real path — so a
 * portfolio upload cannot collide with a logo even if the names match.
 */
export async function uploadImage(
  file: File,
  folder: "avatar" | "logo" | "cover" | "portfolio" | "service",
  ownerId?: string,
): Promise<UploadResult> {
  const type = file.type;
  const ext = extension(type);

  if (!ext) {
    return { ok: false, message: "Use a JPEG, PNG, WebP or AVIF image." };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, message: "That image is larger than 5 MB." };
  }

  if (file.size === 0) {
    return { ok: false, message: "That file is empty." };
  }

  if (!(await hasImageSignature(file, ext))) {
    return { ok: false, message: "That file is not a real image." };
  }

  const name = `${folder}-${ID.unique()}.${ext}`;

  try {
    await storage().createFile({
      bucketId: bucketId(),
      fileId: name,
      file,
      // New Appwrite permission syntax: action("role"). Images are publicly
      // readable; only the uploader may delete theirs, so a stored id from
      // another account can never be deleted on their behalf.
      permissions: ownerId
        ? ['read("any")', `delete("user:${ownerId}")`]
        : ['read("any")'],
    });

    // The row stores `id`; the URL is only for immediate preview.
    return { ok: true, id: name, url: fileUrl(name) };
  } catch (error) {
    if (error instanceof AppwriteException) {
      console.error("[upload] failed", error.code, error.message);
      return { ok: false, message: "The upload did not finish. Try again." };
    }
    throw error;
  }
}

/** Remove a stored image. Missing files are treated as already gone. */
export async function deleteImage(url: string): Promise<void> {
  const name = fileOf(url);
  if (!name || /^(https?:|data:|blob:)/.test(url)) return;

  try {
    await storage().deleteFile({ bucketId: bucketId(), fileId: name });
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 404) return;
    console.error("[upload] delete failed", error);
  }
}

/**
 * Remove an image only when the caller uploaded it.
 *
 * Rows store the file name as a plain string, so a client could point its own
 * row at somebody else's file and trigger the admin delete on the next edit.
 * The file's permissions name its uploader; when ownership cannot be proven
 * (legacy files, file security disabled, storage error) the file is kept.
 * Orphaned storage is harmless; deleting another tenant's image is not.
 */
export async function deleteOwnImage(url: string, ownerId: string): Promise<void> {
  const name = fileOf(url);
  if (!name || !ownerId || /^(https?:|data:|blob:)/.test(url)) return;

  try {
    const file = await storage().getFile({ bucketId: bucketId(), fileId: name });
    const owned = (file.$permissions ?? []).includes(`delete("user:${ownerId}")`);
    if (!owned) return;
  } catch {
    return;
  }

  await deleteImage(url);
}

/** Cheap guard used by the upload route before any work happens. */
export function isImageFile(file: File): boolean {
  return Boolean(extension(file.type)) && file.size > 0 && file.size <= MAX_UPLOAD_BYTES;
}
