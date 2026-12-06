"use client";

import { useRef } from "react";
import { MAX_AVATAR_BYTES } from "@nestly/shared";
import { Button } from "@/components/ui/button";

interface AvatarFieldProps {
  previewUrl: string | null;
  onSelect: (file: File | null) => void;
  onError: (message: string | null) => void;
}

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export function AvatarField({
  previewUrl,
  onSelect,
  onError,
}: AvatarFieldProps): JSX.Element {
  const inputRef = useRef<HTMLInputElement | null>(null);

  function handleFile(file: File | undefined): void {
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      onError("Choose a JPEG, PNG or WebP image");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      onError("That image is larger than 2 MB");
      return;
    }
    onError(null);
    onSelect(file);
  }

  return (
    <div className="flex items-center gap-4">
      <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink/15 bg-bloom-100">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="Your profile photo preview"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/40">
            No photo
          </span>
        )}
      </div>
      <div>
        <input
          ref={inputRef}
          id="avatar"
          type="file"
          accept={ALLOWED.join(",")}
          className="sr-only"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
        <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
          {previewUrl ? "Change photo" : "Upload photo"}
        </Button>
        <p className="mt-1.5 text-[11px] text-ink/50">
          JPEG, PNG or WebP up to 2 MB. Required before your card appears in a deck.
        </p>
      </div>
    </div>
  );
}
