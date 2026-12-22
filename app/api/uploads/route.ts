import "server-only";

import { type NextRequest } from "next/server";

import { requireUser } from "@/lib/api/guard";
import { isImageFile, MAX_UPLOAD_BYTES, uploadImage } from "@/lib/domain/upload";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

type Folder = Parameters<typeof uploadImage>[1];

const FOLDERS = new Set<Folder>(["avatar", "logo", "cover", "portfolio", "service"]);

/**
 * Read a multipart body without ever buffering more than `max` bytes.
 *
 * `request.formData()` parses the whole body first, so the Content-Length check
 * alone is advisory. Consuming the stream with a cap keeps a signed-in caller
 * from exhausting memory with a huge upload; the parsed part is then checked
 * again by the domain.
 */
async function boundedFormData(request: NextRequest, max: number): Promise<FormData | null> {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  // The stream yields Uint8Array<ArrayBufferLike>; Blob's DOM typing wants
  // ArrayBuffer-backed views. The bytes are the same.
  const body = new Blob(chunks as unknown as BlobPart[]);
  const replay = new Request(request.url, { method: "POST", headers: request.headers, body });
  return replay.formData();
}

/**
 * POST /api/uploads — store one image in Appwrite Storage.
 *
 * The file is sent as multipart/form-data. We never read a filename or path
 * from the client: the domain generates the stored id from the folder plus a
 * unique suffix. The row that references the image keeps only that id.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const limit = await rateLimit(`upload:${guarded.actor.userId}`, 20, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  // Cheap guard before the body is parsed; the domain still checks the real
  // File size because this header is optional and can be omitted entirely.
  const length = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(length) && length > MAX_UPLOAD_BYTES + 64 * 1024) {
    return apiError("That image is larger than 5 MB.", 413, "invalid_file");
  }

  let form: FormData;
  try {
    const parsed = await boundedFormData(request, MAX_UPLOAD_BYTES + 64 * 1024);
    if (!parsed) return apiError("That image is larger than 5 MB.", 413, "invalid_file");
    form = parsed;
  } catch {
    return apiError("Invalid upload. Send a form with a file.", 400, "invalid_body");
  }

  const folder = form.get("folder");
  if (typeof folder !== "string" || !FOLDERS.has(folder as Folder)) {
    return apiError("Choose where to save this image.", 400, "invalid_folder");
  }

  const file = form.get("file");
  if (!(file instanceof File) || !isImageFile(file)) {
    return apiError("Use a JPEG, PNG, WebP or AVIF image up to 5 MB.", 400, "invalid_file");
  }

  try {
    const result = await uploadImage(file, folder as Folder, guarded.actor.userId);
    if (!result.ok) return apiError(result.message, 400, "upload_failed");
    return apiOk({ id: result.id, url: result.url });
  } catch (error) {
    console.error("[api] upload failed", error);
    return apiError("The upload did not finish. Try again.", 502, "upload_failed");
  }
}
