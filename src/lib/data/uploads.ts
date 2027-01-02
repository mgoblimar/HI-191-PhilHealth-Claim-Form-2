import "server-only";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { WorkflowError } from "@/lib/domain/workflow";
import { dataDir } from "./store";

// Mock file storage for signatures and consent scans. Replace with a private
// Supabase Storage bucket; claims only keep the returned file name.

const MAX_BYTES = 5 * 1024 * 1024;

const FILE_TYPES = [
  { extension: "pdf", contentType: "application/pdf", signature: Buffer.from("%PDF-") },
  { extension: "png", contentType: "image/png", signature: Buffer.from("89504e470d0a1a0a", "hex") },
  { extension: "jpg", contentType: "image/jpeg", signature: Buffer.from("ffd8ff", "hex") },
];

/** Goes by the first bytes of the file, as its name and declared type can be faked. */
export function saveUpload(bytes: Buffer, allowed: string[]): string {
  const type = FILE_TYPES.find(
    ({ extension, signature }) =>
      allowed.includes(extension) && bytes.subarray(0, signature.length).equals(signature),
  );
  if (!type) {
    throw new WorkflowError(`Choose a ${allowed.join(", ").toUpperCase()} file.`);
  }
  if (bytes.length > MAX_BYTES) throw new WorkflowError("Choose a file smaller than 5 MB.");
  const name = `${randomUUID()}.${type.extension}`;
  mkdirSync(path.join(dataDir(), "uploads"), { recursive: true });
  writeFileSync(path.join(dataDir(), "uploads", name), bytes);
  return name;
}

export function readUpload(name: string): { bytes: Buffer; contentType: string } | null {
  const match = /^[0-9a-f-]{36}\.(pdf|png|jpg)$/.exec(name);
  const type = FILE_TYPES.find(({ extension }) => extension === match?.[1]);
  if (!type) return null;
  try {
    return {
      bytes: readFileSync(path.join(dataDir(), "uploads", name)),
      contentType: type.contentType,
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
