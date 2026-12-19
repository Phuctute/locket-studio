import fs from "node:fs";
import fsPromises from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import multer from "multer";
import * as locketService from "./locketService.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_MEDIA_BYTES = 10 * 1024 * 1024;

const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: MAX_MEDIA_BYTES },
});

const parseOverlay = (raw) => {
  if (!raw) return null;
  if (typeof raw === "object") return raw;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    const err = new Error("Overlay JSON không hợp lệ");
    err.status = 400;
    throw err;
  }
};

const parseRecipients = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((r) => String(r).trim()).filter(Boolean);
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((r) => String(r).trim()).filter(Boolean) : [];
  } catch {
    return String(raw)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
};

export const createApp = () => {
  const app = express();
  const allowedOrigin = process.env.CORS_ORIGIN || "http://localhost:5173,https://locket.vql.vn";

  app.use(
    cors({
      origin: allowedOrigin.split(",").map((s) => s.trim()),
      methods: ["GET", "POST"],
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      apiKeyConfigured: Boolean(process.env.LOCKET_FIREBASE_API_KEY?.trim()),
    });
  });

  app.post("/api/auth/login", async (req, res, next) => {
    try {
      const email = String(req.body?.email || "").trim();
      const password = String(req.body?.password || "");
      if (!email || !password) {
        return res.status(400).json({ message: "Vui lòng nhập đầy đủ email và mật khẩu." });
      }
      const user = await locketService.login(email, password);
      return res.json({ user });
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/auth/refresh", async (req, res, next) => {
    try {
      const refreshToken = String(req.body?.refreshToken || "").trim();
      if (!refreshToken) {
        return res.status(400).json({ message: "Thiếu refreshToken." });
      }
      const session = await locketService.refreshSession(refreshToken);
      return res.json(session);
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/upload", upload.single("media"), async (req, res, next) => {
    const file = req.file;
    try {
      const userId = String(req.body?.userId || "").trim();
      const idToken = String(req.body?.idToken || "").trim();
      const caption = String(req.body?.caption || "");

      if (!file) {
        return res.status(400).json({ message: "Vui lòng chọn ảnh hoặc video để đăng." });
      }
      if (!userId || !idToken) {
        await fsPromises.unlink(file.path).catch(() => {});
        return res.status(400).json({ message: "Thiếu thông tin xác thực (userId / idToken)." });
      }

      const overlay = parseOverlay(req.body?.overlay);
      const recipients = parseRecipients(req.body?.recipients);
      const isImage = file.mimetype?.startsWith("image/");
      const isVideo = file.mimetype?.startsWith("video/");

      if (!isImage && !isVideo) {
        await fsPromises.unlink(file.path).catch(() => {});
        return res.status(400).json({ message: "Chỉ hỗ trợ định dạng ảnh hoặc video." });
      }

      const output = isImage
        ? await locketService.postImage({ userId, idToken, file, caption, overlay, recipients })
        : await locketService.postVideo({ userId, idToken, file, caption, overlay, recipients });

      return res.json({
        ok: true,
        message: isImage ? "Đăng ảnh lên Locket thành công!" : "Đăng video lên Locket thành công!",
        ...output,
      });
    } catch (error) {
      if (file?.path) {
        await fsPromises.unlink(file.path).catch(() => {});
      }
      return next(error);
    }
  });

  const distDir = path.resolve(__dirname, "../../client/dist");
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      return res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ message: "Dung lượng file vượt quá giới hạn 10MB." });
    }
    const status = err.status || 500;
    const message = err.message || "Lỗi máy chủ nội bộ.";
    if (process.env.NODE_ENV !== "production") {
      console.error("[API Error]", status, message);
    }
    return res.status(status).json({ message });
  });

  return app;
};
