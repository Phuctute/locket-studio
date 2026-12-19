import { md5 } from "../utils/md5.js";
import { extractVideoThumbnail } from "../utils/videoThumb.js";

const CREATE_POST_URL = "https://api.locketcamera.com/postMomentV2";

const OVERLAY_PREFIX = {
  time: "🕒 ",
  location: "📍 ",
  music: "🎵 ",
  review: "⭐ ",
  weather: "🌤️ ",
  streak: "🔥 ",
};

const normalizeHexColor = (value, fallback) => {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed) ? trimmed : fallback;
};

const randomSuffix = () => Math.random().toString(16).slice(2, 10);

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

export const directLogin = async (email, password, apiKey) => {
  const key = String(apiKey || "").trim();
  if (!key) {
    throw new Error("Vui lòng nhập Locket Firebase API Key để đăng nhập trực tiếp.");
  }

  const url = `https://www.googleapis.com/identitytoolkit/v3/relyingparty/verifyPassword?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      returnSecureToken: true,
      clientType: "CLIENT_TYPE_IOS",
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Đăng nhập thất bại (${res.status})`);
  }

  return {
    user: {
      localId: data.localId,
      email: data.email,
      displayName: data.displayName || data.email?.split("@")[0] || "Locket User",
      profilePicture: data.profilePicture || "",
      idToken: data.idToken,
      refreshToken: data.refreshToken,
      expiresIn: Number(data.expiresIn) || 3600,
    },
  };
};

export const directRefresh = async (refreshToken, apiKey) => {
  const key = String(apiKey || "").trim();
  if (!key) throw new Error("Thiếu Locket Firebase API Key.");

  const url = `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Làm mới phiên thất bại (${res.status})`);
  }

  return {
    idToken: data.id_token,
    refreshToken: data.refresh_token,
    userId: data.user_id,
    expiresIn: Number(data.expires_in) || 3600,
  };
};

const uploadMediaToFirebase = async ({ bucket, objectPath, contentType, idToken, blob }) => {
  const encodedPath = encodeURIComponent(objectPath);
  const uploadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o?uploadType=media&name=${encodedPath}`;

  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": contentType,
    },
    body: blob,
  });

  const meta = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(meta?.error?.message || `Tải file lên Firebase thất bại (${res.status})`);
  }

  if (!meta?.downloadTokens) {
    throw new Error("Firebase Storage không trả về downloadTokens.");
  }

  return `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodedPath}?alt=media&token=${meta.downloadTokens}`;
};

const createMomentPost = async (idToken, payload) => {
  const res = await fetch(CREATE_POST_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ data: payload }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Không thể đăng lên Locket (${res.status}): ${errText || res.statusText}`);
  }

  return res.json().catch(() => ({ ok: true }));
};

export const directUploadMoment = async ({
  file,
  caption = "",
  overlay = null,
  recipients = [],
  user,
}) => {
  const userId = user.localId;
  const idToken = user.idToken;
  const isVideo = file.type?.startsWith("video/");
  const overlays = buildOverlays({ caption, overlay });
  const normalizedRecipients = Array.isArray(recipients)
    ? recipients.map((r) => String(r).trim()).filter(Boolean)
    : [];
  const recipientFields =
    normalizedRecipients.length > 0
      ? { sent_to_all: false, recipients: normalizedRecipients }
      : { sent_to_all: true, recipients: [] };
  const ts = Date.now();

  if (isVideo) {
    const thumbBlob = await extractVideoThumbnail(file);
    const thumbPath = `users/${userId}/moments/thumbnails/${ts}_${randomSuffix()}.jpg`;
    const thumbnailUrl = await uploadMediaToFirebase({
      bucket: "locket-img",
      objectPath: thumbPath,
      contentType: "image/jpeg",
      idToken,
      blob: thumbBlob,
    });

    const videoPath = `users/${userId}/moments/videos/${ts}_${randomSuffix()}.mp4`;
    const videoUrl = await uploadMediaToFirebase({
      bucket: "locket-video",
      objectPath: videoPath,
      contentType: "video/mp4",
      idToken,
      blob: file,
    });

    const result = await createMomentPost(idToken, {
      thumbnail_url: thumbnailUrl,
      video_url: videoUrl,
      md5: md5(videoUrl),
      ...recipientFields,
      caption: String(caption || ""),
      ...(overlays.length > 0 ? { overlays } : {}),
    });

    return {
      ok: true,
      mediaType: "video",
      thumbnailUrl,
      videoUrl,
      message: "Đăng video lên Locket thành công!",
      result,
    };
  }

  const contentType = file.type?.startsWith("image/") ? file.type : "image/webp";
  const ext = contentType.includes("jpeg") ? "jpg" : contentType.includes("png") ? "png" : "webp";
  const objectPath = `users/${userId}/moments/thumbnails/${ts}_${randomSuffix()}.${ext}`;
  const thumbnailUrl = await uploadMediaToFirebase({
    bucket: "locket-img",
    objectPath,
    contentType,
    idToken,
    blob: file,
  });

  const result = await createMomentPost(idToken, {
    thumbnail_url: thumbnailUrl,
    caption: String(caption || ""),
    ...recipientFields,
    ...(overlays.length > 0 ? { overlays } : {}),
  });

  return {
    ok: true,
    mediaType: "image",
    thumbnailUrl,
    message: "Đăng ảnh lên Locket thành công!",
    result,
  };
};
