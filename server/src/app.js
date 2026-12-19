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
const MAX_MEDIA_BYTES = 15 * 1024 * 1024;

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

const getAuthFromReq = (req) => {
  const authHeader = String(req.headers.authorization || "");
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const userId = String(req.headers["x-locket-uid"] || "").trim();
  return { userId, idToken };
};

export const createApp = () => {
  const app = express();
  const allowedOrigin = process.env.CORS_ORIGIN || "http://localhost:5173,https://locket.vql.vn";

  app.use(
    cors({
      origin: allowedOrigin.split(",").map((s) => s.trim()),
      methods: ["GET", "POST", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization", "x-locket-uid"],
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      sdk: "locket.js",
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

  app.get("/api/locket/friends", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để tải danh sách bạn bè." });
      }
      const friends = await locketService.getFriends({ userId, idToken });
      return res.json({ friends });
    } catch (error) {
      return next(error);
    }
  });

  app.get("/api/locket/moments", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để xem lịch sử Locket." });
      }
      const data = await locketService.getMoments({
        userId,
        idToken,
        limit: Number(req.query?.limit) || 24,
        pageToken: req.query?.pageToken ? String(req.query.pageToken) : null,
        filteredByUserId: req.query?.userId ? String(req.query.userId) : null,
      });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.delete("/api/locket/moments/:momentUid", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      const momentUid = String(req.params?.momentUid || "").trim();
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để xoá khoảnh khắc." });
      }
      if (!momentUid) {
        return res.status(400).json({ message: "Thiếu momentUid." });
      }
      await locketService.deleteMoment({ userId, idToken, momentUid });
      return res.json({ ok: true, message: "Đã xoá khoảnh khắc trên Locket!" });
    } catch (error) {
      return next(error);
    }
  });

  app.get("/api/locket/moments/:momentUid/views", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      const momentUid = String(req.params?.momentUid || "").trim();
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để xem lượt xem." });
      }
      if (!momentUid) {
        return res.status(400).json({ message: "Thiếu momentUid." });
      }
      const data = await locketService.getMomentViews({ userId, idToken, momentUid });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/moments/:momentUid/react", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      const momentUid = String(req.params?.momentUid || "").trim();
      const reaction = String(req.body?.reaction || "❤️").trim();
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để thả cảm xúc." });
      }
      if (!momentUid) {
        return res.status(400).json({ message: "Thiếu momentUid." });
      }
      const data = await locketService.reactToMoment({ userId, idToken, momentUid, reaction });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/moments/:momentUid/comment", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      const momentUid = String(req.params?.momentUid || "").trim();
      const receiverUid = String(req.body?.receiverUid || userId || "").trim();
      const text = String(req.body?.text || "").trim();
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để bình luận." });
      }
      if (!momentUid || !receiverUid || !text) {
        return res.status(400).json({ message: "Thiếu nội dung hoặc thông tin khoảnh khắc." });
      }
      const data = await locketService.commentOnMoment({
        userId,
        idToken,
        momentUid,
        receiverUid,
        text,
      });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.get("/api/locket/conversations", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để xem tin nhắn." });
      }
      const conversations = await locketService.getConversations({ userId, idToken });
      return res.json({ conversations });
    } catch (error) {
      return next(error);
    }
  });

  app.get("/api/locket/messages", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để xem tin nhắn." });
      }
      const conversationId = req.query?.conversationId ? String(req.query.conversationId) : null;
      const otherUserId = req.query?.otherUserId ? String(req.query.otherUserId) : null;
      if (!conversationId && !otherUserId) {
        return res.status(400).json({ message: "Thiếu conversationId hoặc otherUserId." });
      }
      const messages = await locketService.getMessages({
        userId,
        idToken,
        conversationId,
        otherUserId,
      });
      return res.json({ messages });
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/messages", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để gửi tin nhắn." });
      }
      const receiverUid = String(req.body?.receiverUid || "").trim();
      const text = String(req.body?.text || "").trim();
      if (!receiverUid || !text) {
        return res.status(400).json({ message: "Thiếu người nhận hoặc nội dung tin nhắn." });
      }
      const message = await locketService.sendMessage({ userId, idToken, receiverUid, text });
      return res.json({ ok: true, message });
    } catch (error) {
      return next(error);
    }
  });

  app.delete("/api/locket/messages", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để thu hồi tin nhắn." });
      }
      const conversationId = String(req.query?.conversationId || req.body?.conversationId || "").trim();
      const messageId = String(req.query?.messageId || req.body?.messageId || "").trim();
      if (!conversationId || !messageId) {
        return res.status(400).json({ message: "Thiếu conversationId hoặc messageId." });
      }
      const data = await locketService.deleteChatMessage({ userId, idToken, conversationId, messageId });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/messages/react", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để thả cảm xúc tin nhắn." });
      }
      const conversationId = String(req.body?.conversationId || "").trim();
      const messageId = String(req.body?.messageId || "").trim();
      const emoji = req.body?.emoji ? String(req.body.emoji).trim() : null;
      if (!conversationId || !messageId) {
        return res.status(400).json({ message: "Thiếu conversationId hoặc messageId." });
      }
      const data = await locketService.reactToChatMessage({
        userId,
        idToken,
        conversationId,
        messageId,
        emoji,
      });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/conversations/read", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập." });
      }
      const conversationId = req.body?.conversationId ? String(req.body.conversationId).trim() : null;
      const otherUserId = req.body?.otherUserId ? String(req.body.otherUserId).trim() : null;
      if (!conversationId && !otherUserId) {
        return res.status(400).json({ message: "Thiếu conversationId hoặc otherUserId." });
      }
      const data = await locketService.markConversationRead({
        userId,
        idToken,
        conversationId,
        otherUserId,
      });
      return res.json(data);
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
      const isPrivate = req.body?.isPrivate === "true" || req.body?.isPrivate === true;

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
        ? await locketService.postImage({ userId, idToken, file, caption, overlay, recipients, isPrivate })
        : await locketService.postVideo({ userId, idToken, file, caption, overlay, recipients, isPrivate });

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
      return res.status(400).json({ message: "Dung lượng file vượt quá giới hạn 15MB." });
    }
    const status = err.status || 500;
    const message = err.message || "Lỗi máy chủ nội bộ.";
    console.error("[API Error]", status, message);
    return res.status(status).json({ message });
  });

  return app;
};
