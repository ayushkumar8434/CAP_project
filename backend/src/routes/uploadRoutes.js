import { Router } from "express";
import multer from "multer";
import crypto from "crypto";
import path from "path";
import sharp from "sharp";
import { fileURLToPath } from "url";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { rateLimit } from "../middleware/rateLimit.js";
import Image from "../models/Image.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Older uploads were saved here. They are still served, new ones go to the database.
export const UPLOAD_DIR = path.join(__dirname, "../../uploads");

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 4 },
  fileFilter: (req, file, cb) =>
    ALLOWED.has(file.mimetype) ? cb(null, true) : cb(new Error("Only JPG, PNG or WEBP images are allowed.")),
});

// Checks the real file signature, since the client-declared mimetype can be faked.
function hasImageSignature(buf) {
  const isPng = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp = buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP";
  return isPng || isJpg || isWebp;
}

const router = Router();

// POST /api/uploads  (field name: images, up to 4 files, 5MB each)
// Each photo is straightened, shrunk to 1200px and saved as WEBP, so a listing costs about 100 KB instead of 5 MB.
router.post("/", authMiddleware, rateLimit({ max: 20 }), (req, res) => {
  upload.array("images", 4)(req, res, async (err) => {
    if (err) {
      const message =
        err.code === "LIMIT_FILE_SIZE" ? "Each image must be 5MB or smaller."
        : err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE" ? "You can upload up to 4 images."
        : err.message;
      return res.status(400).json({ success: false, message });
    }
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: "No images received." });
    }
    if (!req.files.every((f) => hasImageSignature(f.buffer))) {
      return res.status(400).json({ success: false, message: "One of the files is not a valid image." });
    }
    try {
      const saved = [];
      for (const file of req.files) {
        const data = await sharp(file.buffer)
          .rotate()
          .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer();
        const name = `${crypto.randomUUID()}.webp`;
        await Image.create({ name, contentType: "image/webp", data, owner: req.user.id });
        saved.push(`/uploads/${name}`);
      }
      return res.status(201).json({ success: true, urls: saved });
    } catch (e) {
      console.error("Upload error:", e.message);
      return res.status(400).json({ success: false, message: "We could not read that image. Try another file." });
    }
  });
});

/** GET /uploads/:name: serves a photo from the database. Falls through to the old disk folder when it is not there. */
export async function serveUpload(req, res, next) {
  if (!/^[a-f0-9-]{36}\.webp$/.test(req.params.name)) return next();
  try {
    const image = await Image.findOne({ name: req.params.name }).select("contentType data");
    if (!image) return next();
    res.set({ "Content-Type": image.contentType, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" });
    return res.send(image.data);
  } catch (e) {
    return next(e);
  }
}

export default router;
