import { getR2Object, isR2Configured, putR2Object } from "@/lib/cloudflare/r2";
import { isWorkersRuntime } from "@/lib/cloudflare/runtime";
import { env } from "@/lib/env/server";
import {
  createStorageKey,
  isAllowedUpload,
  readUpload as readLocalUpload,
  saveUpload as saveLocalUpload,
} from "@/lib/storage/local";

export async function saveObject({
  workspaceId,
  filename,
  mimeType,
  bytes,
}: {
  workspaceId: string;
  filename: string;
  mimeType: string;
  bytes: Buffer;
}) {
  if (!isAllowedUpload(mimeType, bytes.length)) {
    throw new Error("Upload type or size is not allowed.");
  }

  if (getUploadStorage() === "r2") {
    if (!isR2Configured()) {
      throw new Error("R2 must be configured in production.");
    }

    const storageKey = createStorageKey(workspaceId, filename);
    await putR2Object({
      key: storageKey,
      body: bytes,
      contentType: mimeType,
    });

    return {
      storageKey,
      filename,
      mimeType,
      size: bytes.length,
    };
  }

  return saveLocalUpload({ workspaceId, filename, mimeType, bytes });
}

export async function readObject(storageKey: string) {
  if (getUploadStorage() === "r2") {
    if (!isR2Configured()) {
      throw new Error("R2 must be configured in production.");
    }
    return getR2Object(storageKey);
  }

  return readLocalUpload(storageKey);
}

function getUploadStorage() {
  return env.UPLOAD_STORAGE ?? (env.ENV === "production" || isWorkersRuntime() ? "r2" : "local");
}

export {
  parseAttachmentPath,
  resignAttachmentFileUrl,
  signedAttachmentPath,
  verifyStorageKeySignature,
} from "@/lib/storage/signed";
export { isAllowedUpload };
