import crypto from "node:crypto";
import fs from "node:fs/promises";
import {
  CREATE_POST_URL,
  UPLOADER_HEADERS,
  buildLoginHeaders,
  getLoginUrl,
  getRefreshUrl,
} from "./constants.js";
import { extractThumbnail } from "./videoService.js";

const ensureApiKey = () => {
  const apiKey = process.env.LOCKET_FIREBASE_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      "Thiếu LOCKET_FIREBASE_API_KEY trong server/.env. Vui lòng cấu hình khóa hoặc dùng chế độ Demo."
    );
    err.status = 500;
    throw err;
  }
  return apiKey;
};

const safeUnlink = async (filePath) => {
  if (!filePath) return;
  await fs.unlink(filePath).catch(() => {});
};

const normalizeHexColor = (value, fallback) => {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed) ? trimmed : fallback;
};

export const login = async (email, password) => {
  const apiKey = ensureApiKey();
  const response = await fetch(getLoginUrl(apiKey), {
    method: "POST",
    headers: buildLoginHeaders(),
    body: JSON.stringify({
      email,
      password,
      returnSecureToken: true,
      clientType: "CLIENT_TYPE_IOS",
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = data?.error?.message || `Đăng nhập thất bại (${response.status})`;
    const err = new Error(msg);
    err.status = response.status >= 400 && response.status < 500 ? 401 : 502;
    throw err;
  }

  return {
    localId: data.localId,
    email: data.email,
    displayName: data.displayName || data.email?.split("@")[0] || "Locket User",
    profilePicture: data.profilePicture || "",
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresIn: Number(data.expiresIn) || 3600,
  };
};

export const refreshSession = async (refreshToken) => {
  const apiKey = ensureApiKey();
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });

  const response = await fetch(getRefreshUrl(apiKey), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg = data?.error?.message || `Làm mới phiên thất bại (${response.status})`;
    const err = new Error(msg);
    err.status = 401;
    throw err;
  }

  return {
    idToken: data.id_token,
    refreshToken: data.refresh_token,
    userId: data.user_id,
    expiresIn: Number(data.expires_in) || 3600,
  };
};

const OVERLAY_PREFIX = {
  time: "🕒 ",
  location: "📍 ",
  music: "🎵 ",
  review: "⭐ ",
  weather: "🌤️ ",
  streak: "🔥 ",
};

export const buildOverlays = ({ caption = "", overlay = null } = {}) => {
  const rawText = String(overlay?.text ?? caption ?? "").trim();
  if (!rawText) return [];

  const type = overlay?.type || "standard";
  const prefix = OVERLAY_PREFIX[type] || "";
  const text = prefix && !rawText.startsWith(prefix.trim()) ? `${prefix}${rawText}` : rawText;

  const isColored = type === "color" || type === "gradient" || type === "streak";
  const bgColors = isColored
    ? Array.isArray(overlay?.colors)
      ? overlay.colors
          .slice(0, 3)
          .map((c) => normalizeHexColor(c, null))
          .filter(Boolean)
      : []
    : [];

  const textColor = isColored
    ? normalizeHexColor(overlay?.textColor, "#FFFFFFE6")
    : "#FFFFFFE6";

  const background =
    bgColors.length > 0
      ? { material_blur: "ultra_thin", colors: bgColors }
      : { material_blur: "ultra_thin", colors: [] };

  const overlayId =
    type === "time"
      ? "caption:time"
      : type === "location"
        ? "caption:location"
        : type === "music"
          ? "caption:music"
          : type === "review"
            ? "caption:review"
            : type === "weather"
              ? "caption:weather"
              : type === "streak"
                ? "caption:streak"
                : "caption:standard";

  return [
    {
      data: {
        text,
        text_color: textColor,
        type: isColored && bgColors.length > 0 ? "static_content" : "standard",
        max_lines: {
          "@type": "type.googleapis.com/google.protobuf.Int64Value",
          value: "4",
        },
        background,
      },
      alt_text: text,
      overlay_id: overlayId,
      overlay_type: "caption",
    },
  ];
};

const uploadResumableToFirebase = async ({
  bucket,
  objectPath,
  contentType,
  userId,
  idToken,
  buffer,
}) => {
  const encodedPath = encodeURIComponent(objectPath);
  const startUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodedPath}?uploadType=resumable&name=${encodedPath}`;

  const appCheckToken = process.env.LOCKET_APP_CHECK_TOKEN?.trim();
  const initHeaders = {
    "content-type": "application/json; charset=UTF-8",
    authorization: `Bearer ${idToken}`,
    "x-goog-upload-protocol": "resumable",
    accept: "*/*",
    "x-goog-upload-command": "start",
    "x-goog-upload-content-length": String(buffer.length),
    "accept-language": "vi-VN,vi;q=0.9",
    "x-firebase-storage-version": "ios/10.13.0",
    "user-agent": "com.locket.Locket/1.43.1 iPhone/17.3 hw/iPhone15_3 (GTMSUF/1)",
    "x-goog-upload-content-type": contentType,
    "x-firebase-gmpid": "1:641029076083:ios:cc8eb46290d69b234fa609",
    ...(appCheckToken ? { "x-firebase-appcheck": appCheckToken } : {}),
  };

  const bodyContentType = contentType.startsWith("image/") ? "image/*" : contentType;

  const initRes = await fetch(startUrl, {
    method: "POST",
    headers: initHeaders,
    body: JSON.stringify({
      name: objectPath,
      contentType: bodyContentType,
      bucket: "",
      metadata: { creator: userId, visibility: "private" },
    }),
  });

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => "");
    console.error("[Firebase Upload Init Error]", bucket, initRes.status, errText);
    const err = new Error(
      `Failed to start Firebase upload (${initRes.status}): ${errText || initRes.statusText}`
    );
    err.status = initRes.status;
    throw err;
  }

  const uploadUrl = initRes.headers.get("X-Goog-Upload-URL");
  if (!uploadUrl) {
    throw new Error("Missing X-Goog-Upload-URL from Firebase Storage");
  }

  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: UPLOADER_HEADERS,
    body: buffer,
  });

  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => "");
    console.error("[Firebase Upload PUT Error]", bucket, putRes.status, errText);
    const err = new Error(
      `Failed to upload media bytes (${putRes.status}): ${errText || putRes.statusText}`
    );
    err.status = putRes.status;
    throw err;
  }

  const metaUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodedPath}`;
  const metaRes = await fetch(metaUrl, {
    method: "GET",
    headers: {
      "content-type": "application/json; charset=UTF-8",
      authorization: `Bearer ${idToken}`,
    },
  });

  if (!metaRes.ok) {
    throw new Error(`Failed to retrieve download token: ${metaRes.status}`);
  }

  const meta = await metaRes.json();
  if (!meta?.downloadTokens) {
    throw new Error("Missing downloadTokens from Firebase Storage metadata");
  }

  return `${metaUrl}?alt=media&token=${meta.downloadTokens}`;
};

export const uploadImageToFirebaseStorage = async (
  userId,
  idToken,
  imageBuffer,
  contentType = "image/webp"
) => {
  const ext = contentType.includes("jpeg") ? "jpg" : contentType.includes("png") ? "png" : "webp";
  const fileName = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const objectPath = `users/${userId}/moments/thumbnails/${fileName}`;
  return uploadResumableToFirebase({
    bucket: "locket-img",
    objectPath,
    contentType,
    userId,
    idToken,
    buffer: imageBuffer,
  });
};

export const uploadVideoToFirebaseStorage = async (userId, idToken, videoBuffer) => {
  const fileName = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}.mp4`;
  const objectPath = `users/${userId}/moments/videos/${fileName}`;
  return uploadResumableToFirebase({
    bucket: "locket-video",
    objectPath,
    contentType: "video/mp4",
    userId,
    idToken,
    buffer: videoBuffer,
  });
};

const createMomentPost = async (idToken, payload) => {
  const response = await fetch(CREATE_POST_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ data: payload }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Failed to create Locket moment (${response.status}): ${errText || response.statusText}`);
  }

  return response.json().catch(() => ({ ok: true }));
};

const buildRecipientFields = (recipients) => {
  const list = Array.isArray(recipients)
    ? recipients.map((r) => String(r).trim()).filter(Boolean)
    : [];
  return list.length > 0
    ? { sent_to_all: false, recipients: list }
    : { sent_to_all: true, recipients: [] };
};

export const postImage = async ({
  userId,
  idToken,
  file,
  caption = "",
  overlay = null,
  recipients = [],
}) => {
  try {
    const buffer = await fs.readFile(file.path);
    const contentType = file.mimetype?.startsWith("image/") ? file.mimetype : "image/webp";
    const thumbnailUrl = await uploadImageToFirebaseStorage(userId, idToken, buffer, contentType);
    const overlays = buildOverlays({ caption, overlay });

    const data = {
      thumbnail_url: thumbnailUrl,
      caption: String(caption || ""),
      ...buildRecipientFields(recipients),
      ...(overlays.length > 0 ? { overlays } : {}),
    };

    const result = await createMomentPost(idToken, data);
    return { mediaType: "image", thumbnailUrl, result };
  } finally {
    await safeUnlink(file?.path);
  }
};

export const postVideo = async ({
  userId,
  idToken,
  file,
  caption = "",
  overlay = null,
  recipients = [],
}) => {
  try {
    const videoBuffer = await fs.readFile(file.path);
    const thumbBuffer = await extractThumbnail(file.path);
    const thumbnailUrl = await uploadImageToFirebaseStorage(
      userId,
      idToken,
      thumbBuffer,
      "image/jpeg"
    );
    const videoUrl = await uploadVideoToFirebaseStorage(userId, idToken, videoBuffer);
    const md5 = crypto.createHash("md5").update(videoUrl).digest("hex");
    const overlays = buildOverlays({ caption, overlay });

    const data = {
      thumbnail_url: thumbnailUrl,
      video_url: videoUrl,
      md5,
      ...buildRecipientFields(recipients),
      caption: String(caption || ""),
      ...(overlays.length > 0 ? { overlays } : {}),
    };

    const result = await createMomentPost(idToken, data);
    return { mediaType: "video", thumbnailUrl, videoUrl, result };
  } finally {
    await safeUnlink(file?.path);
  }
};
