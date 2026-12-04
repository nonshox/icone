"use client";

import { Camera, ImageIcon, Loader2, UploadCloud } from "lucide-react";
import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { useUploadImage, type UploadFolder } from "@/lib/api/barber-queries";
import { imageUrl } from "@/lib/client/files";
import { cn } from "@/lib/utils";

type Props = {
  /** Stored Appwrite file id, or a legacy external URL. */
  value: string;
  /** Called with the stored file id — never with a preview URL. */
  onChange: (id: string) => void;
  folder: UploadFolder;
  id?: string;
  label?: ReactNode;
  hint?: boolean;
};

type Phase = "idle" | "uploading" | "done" | "error";

/**
 * Reusable image picker. It posts the raw File as multipart/form-data and
 * hands the resulting Appwrite file id back to the caller; the preview URL is
 * only kept locally for immediate feedback.
 */
export function ImageUpload({
  value,
  onChange,
  folder,
  id,
  label,
  hint = true,
}: Props) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadImage();

  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [preview, setPreview] = useState("");

  const busy = phase === "uploading";
  const src = imageUrl(value) || preview;

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset so picking the same file twice still fires a change event.
    event.target.value = "";
    if (!file) return;

    setPhase("uploading");
    setProgress(0);
    setPreview("");

    try {
      const result = await upload.mutateAsync({
        file,
        folder,
        onProgress: setProgress,
      });
      setPreview(result.url);
      onChange(result.id);
      setPhase("done");
    } catch {
      setPhase("error");
    }
  }

  return (
    <div className="space-y-2">
      {label ? <p className="text-sm font-medium">{label}</p> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border border-border bg-muted",
            folder === "avatar" ? "size-24 shrink-0" : "aspect-[4/3] w-full max-w-56 shrink-0",
          )}
        >
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" className="size-full object-cover" />
          ) : (
            <span className="grid size-full place-items-center text-muted-foreground">
              <ImageIcon className="size-7" aria-hidden />
            </span>
          )}
          {busy ? (
            <div className="absolute inset-0 grid place-items-center bg-background/60 backdrop-blur-sm">
              <div className="flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-xs font-medium shadow-sm">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                {progress > 0 ? `${progress}%` : <T k="upload.uploading" />}
              </div>
            </div>
          ) : null}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/*"
            disabled={busy}
            onChange={onFile}
            className="sr-only"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              <UploadCloud className="size-4" aria-hidden />
              <T k={value ? "upload.change" : "upload.pick"} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                const input = inputRef.current;
                if (!input) return;
                input.setAttribute("capture", "environment");
                input.click();
                input.removeAttribute("capture");
              }}
            >
              <Camera className="size-4" aria-hidden />
              <T k="upload.camera" />
            </Button>
          </div>
          {hint ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              <T k="upload.hint" />
            </p>
          ) : null}
          {phase === "done" ? (
            <p role="status" className="text-xs text-brand-strong">
              <T k="upload.done" />
            </p>
          ) : phase === "error" ? (
            <p role="alert" className="text-xs text-destructive">
              <T k="upload.failed" />
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
