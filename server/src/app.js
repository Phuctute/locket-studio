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
const MAX_MEDIA_BYTES = 25 * 1024 * 1024;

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

  app.get("/api/locket/presets", (_req, res) => {
    res.json({
      presets: locketService.getCaptionPresets(),
      reactions: locketService.OFFICIAL_REACTIONS,
    });
  });

  app.get("/api/locket/media", async (req, res, next) => {
    try {
      const rawUrl = String(req.query?.url || "").trim();
      const filename = String(req.query?.filename || "locket-tuco.webp")
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(0, 80);
      let parsed;
      try {
        parsed = new URL(rawUrl);
      } catch {
        return res.status(400).json({ message: "URL không hợp lệ." });
      }
      if (parsed.protocol !== "https:" || parsed.hostname !== "firebasestorage.googleapis.com") {
        return res.status(403).json({ message: "Chỉ hỗ trợ tải file từ Locket Storage." });
      }
      const upstream = await fetch(parsed.toString());
      if (!upstream.ok) {
        return res.status(upstream.status).json({ message: "Không thể tải file từ Storage." });
      }
      const contentType = upstream.headers.get("content-type") || "application/octet-stream";
      res.setHeader("Content-Type", contentType);
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      const buf = Buffer.from(await upstream.arrayBuffer());
      return res.send(buf);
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
      const refresh = req.query?.refresh === "true" || req.query?.refresh === "1";
      const friends = await locketService.getFriends({ userId, idToken, refresh });
      return res.json({ friends });
    } catch (error) {
      return next(error);
    }
  });

  app.get("/api/locket/friends/requests", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để xem lời mời kết bạn." });
      }
      const data = await locketService.getFriendRequests({ userId, idToken });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.get("/api/locket/friends/lookup", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      const username = String(req.query?.username || "").trim();
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để tìm kiếm." });
      }
      if (!username) {
        return res.status(400).json({ message: "Vui lòng nhập @username." });
      }
      const profile = await locketService.lookupUserByUsername({ userId, idToken, username });
      return res.json({ profile });
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/friends/request", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      const uid = req.body?.uid ? String(req.body.uid).trim() : null;
      const username = req.body?.username ? String(req.body.username).trim() : null;
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để gửi lời mời." });
      }
      if (!uid && !username) {
        return res.status(400).json({ message: "Thiếu UID hoặc @username." });
      }
      const data = await locketService.sendFriendRequest({ userId, idToken, uid, username });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/friends/accept", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      const uid = String(req.body?.uid || "").trim();
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để chấp nhận lời mời." });
      }
      if (!uid) return res.status(400).json({ message: "Thiếu UID." });
      const data = await locketService.acceptFriendRequest({ userId, idToken, uid });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.delete("/api/locket/friends/:uid", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      const uid = String(req.params?.uid || "").trim();
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để xoá bạn." });
      }
      if (!uid) return res.status(400).json({ message: "Thiếu UID." });
      const data = await locketService.removeFriend({ userId, idToken, uid });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/friends/block", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      const uid = String(req.body?.uid || "").trim();
      const unblock = Boolean(req.body?.unblock);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập." });
      }
      if (!uid) return res.status(400).json({ message: "Thiếu UID." });
      const data = await locketService.blockFriend({ userId, idToken, uid, unblock });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/profile", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để cập nhật hồ sơ." });
      }
      const data = await locketService.updateProfile({
        userId,
        idToken,
        firstName: req.body?.firstName,
        lastName: req.body?.lastName,
        birthdate: req.body?.birthdate,
      });
      return res.json(data);
    } catch (error) {
      return next(error);
    }
  });

  app.post("/api/locket/profile/avatar", upload.single("avatar"), async (req, res, next) => {
    const file = req.file;
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        if (file?.path) await fsPromises.unlink(file.path).catch(() => {});
        return res.status(401).json({ message: "Vui lòng đăng nhập để đổi ảnh đại diện." });
      }
      if (!file) {
        return res.status(400).json({ message: "Vui lòng chọn ảnh đại diện." });
      }
      const data = await locketService.updateAvatar({ userId, idToken, file });
      return res.json(data);
    } catch (error) {
      if (file?.path) await fsPromises.unlink(file.path).catch(() => {});
      return next(error);
    }
  });

  app.get("/api/locket/rollcall", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập để xem Rollcall." });
      }
      const data = await locketService.getRollcall({
        userId,
        idToken,
        week: req.query?.week ? Number(req.query.week) : null,
        year: req.query?.year ? Number(req.query.year) : null,
      });
      return res.json(data);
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

  app.post("/api/locket/moments/:momentUid/view", async (req, res, next) => {
    try {
      const { userId, idToken } = getAuthFromReq(req);
      const momentUid = String(req.params?.momentUid || "").trim();
      if (!userId || !idToken) {
        return res.status(401).json({ message: "Vui lòng đăng nhập." });
      }
      if (!momentUid) return res.status(400).json({ message: "Thiếu momentUid." });
      const data = await locketService.markMomentViewed({ userId, idToken, momentUid });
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
      const momentUid = req.body?.momentUid ? String(req.body.momentUid).trim() : null;
      if (!receiverUid || (!text && !momentUid)) {
        return res.status(400).json({ message: "Thiếu người nhận hoặc nội dung tin nhắn." });
      }
      const message = await locketService.sendMessage({
        userId,
        idToken,
        receiverUid,
        text,
        momentUid,
      });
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
      const headerAuth = getAuthFromReq(req);
      const userId = String(headerAuth.userId || req.body?.userId || "").trim();
      const idToken = String(headerAuth.idToken || req.body?.idToken || "").trim();
      const caption = String(req.body?.caption || "");
      const isPrivate = req.body?.isPrivate === "true" || req.body?.isPrivate === true;
      const recipientMode = String(req.body?.recipientMode || "").trim();

      if (!file) {
        return res.status(400).json({ message: "Vui lòng chọn ảnh hoặc video để đăng." });
      }
      if (!userId || !idToken) {
        await fsPromises.unlink(file.path).catch(() => {});
        return res.status(401).json({ message: "Vui lòng đăng nhập để đăng ảnh/video." });
      }

      const overlay = parseOverlay(req.body?.overlay);
      const recipients = parseRecipients(req.body?.recipients);
      if (recipientMode === "selected" && recipients.length === 0) {
        await fsPromises.unlink(file.path).catch(() => {});
        return res.status(400).json({ message: "Vui lòng chọn ít nhất 1 bạn bè để gửi." });
      }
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
      return res.status(400).json({ message: "Dung lượng file vượt quá giới hạn 25MB." });
    }
    const status = err.status || 500;
    const message = err.message || "Lỗi máy chủ nội bộ.";
    console.error("[API Error]", status, message);
    return res.status(status).json({ message });
  });

  return app;
};
