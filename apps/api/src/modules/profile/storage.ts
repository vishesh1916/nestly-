import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface AvatarUpload {
  userId: string;
  buffer: Buffer;
  mime: "image/jpeg" | "image/png" | "image/webp";
}

export interface AvatarStorage {
  uploadAvatar(input: AvatarUpload): Promise<string>;
}

const EXTENSIONS: Record<AvatarUpload["mime"], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Supabase Storage (production path). Bucket must be public-read. */
export function createSupabaseAvatarStorage(
  client: SupabaseClient,
  bucket: string,
): AvatarStorage {
  return {
    async uploadAvatar({ userId, buffer, mime }) {
      const path = `${userId}/${randomUUID()}.${EXTENSIONS[mime]}`;
      const { error } = await client.storage.from(bucket).upload(path, buffer, {
        contentType: mime,
        upsert: true,
      });
      if (error) {
        throw new Error(`Supabase storage upload failed: ${error.message}`);
      }
      const { data } = client.storage.from(bucket).getPublicUrl(path);
      return data.publicUrl;
    },
  };
}

/**
 * Dev-only fallback so onboarding works without Supabase credentials.
 * Files land in apps/api/var/uploads and are served from /uploads.
 */
export function createLocalAvatarStorage(options: {
  directory: string;
  publicBaseUrl: string;
}): AvatarStorage {
  return {
    async uploadAvatar({ userId, buffer, mime }) {
      const dir = join(options.directory, "avatars");
      await mkdir(dir, { recursive: true });
      const filename = `${userId}-${randomUUID()}.${EXTENSIONS[mime]}`;
      await writeFile(join(dir, filename), buffer);
      return `${options.publicBaseUrl.replace(/\/$/, "")}/uploads/avatars/${filename}`;
    },
  };
}
