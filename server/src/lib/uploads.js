// Upload handling. Files are received into memory with strict size limits,
// identified by their actual leading bytes (not the client-supplied name or
// MIME type), and written under a random name. Resumes are private (served
// only to an authenticated admin); article covers are public.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import multer from "multer";
import { HttpError } from "./validate.js";

const SIGNATURES = {
  pdf: { mime: "application/pdf", test: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    // ZIP container that holds a Word document part.
    test: (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04 && b.includes("word/"),
  },
  jpg: { mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: {
    mime: "image/png",
    test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  webp: {
    mime: "image/webp",
    test: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
  },
};

export const RESUME_TYPES = ["pdf", "docx"];
export const IMAGE_TYPES = ["jpg", "png", "webp"];
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;
export const COVER_MAX_BYTES = 3 * 1024 * 1024;

export function memoryUpload(field, maxBytes) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 20, fieldSize: 20 * 1024 },
  }).single(field);

  return (req, res, next) =>
    upload(req, res, (err) => {
      if (!err) return next();
      if (err.code === "LIMIT_FILE_SIZE")
        return next(new HttpError(413, `File is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).`));
      if (err instanceof multer.MulterError) return next(new HttpError(400, "Invalid upload."));
      next(err);
    });
}

export function detectType(buffer, allowed) {
  for (const ext of allowed) if (SIGNATURES[ext].test(buffer)) return { ext, mime: SIGNATURES[ext].mime };
  return null;
}

export function saveFile(dir, buffer, ext) {
  fs.mkdirSync(dir, { recursive: true });
  const name = `${crypto.randomBytes(16).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(dir, name), buffer, { mode: 0o640 });
  return name;
}

export function removeFile(dir, name) {
  if (!name || !/^[a-f0-9]{32}\.[a-z]+$/.test(name)) return;
  try {
    fs.rmSync(path.join(dir, name), { force: true });
  } catch {
    // Best effort: an orphaned file is harmless and never referenced again.
  }
}

// Only names we generated are ever resolved — no path traversal possible.
export function resolveStored(dir, name) {
  if (!name || !/^[a-f0-9]{32}\.[a-z]+$/.test(name)) return null;
  const full = path.join(dir, name);
  return fs.existsSync(full) ? full : null;
}

// Display-safe original filename.
export function safeOriginalName(name) {
  return String(name || "resume")
    .replace(/[^\w.\- ()]+/g, "_")
    .slice(0, 120);
}
