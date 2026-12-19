import { directLogin, directRefresh, directUploadMoment } from "./locketClient.js";

const parseJsonSafe = async (res) => {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || `Yêu cầu thất bại (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
};

const authHeaders = (user) => ({
  Authorization: `Bearer ${user.idToken}`,
  "x-locket-uid": user.localId,
});

export const detectRuntime = async () => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch("/api/health", { signal: controller.signal });
    if (!res.ok) throw new Error("No backend");
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) throw new Error("Not JSON");
    const data = await res.json();
    if (data?.ok === true) {
      return {
        mode: "backend",
        apiKeyConfigured: Boolean(data.apiKeyConfigured),
      };
    }
    throw new Error("Invalid health payload");
  } catch {
    return {
      mode: "standalone",
      apiKeyConfigured: Boolean(import.meta.env.VITE_LOCKET_FIREBASE_API_KEY),
    };
  } finally {
    clearTimeout(timer);
  }
};

export const checkHealth = detectRuntime;

export const login = async (email, password, { mode = "backend", apiKey = "" } = {}) => {
  if (mode === "standalone") {
    return directLogin(email, password, apiKey);
  }
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return parseJsonSafe(res);
};

export const refreshSession = async (refreshToken, { mode = "backend", apiKey = "" } = {}) => {
  if (mode === "standalone") {
    return directRefresh(refreshToken, apiKey);
  }
  const res = await fetch("/api/auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  return parseJsonSafe(res);
};

export const fetchPresets = async ({ mode = "backend" } = {}) => {
  if (mode === "standalone") return { presets: [], reactions: [] };
  const res = await fetch("/api/locket/presets");
  return parseJsonSafe(res);
};

export const buildMediaDownloadUrl = (url, filename = "locket-tuco.webp") => {
  if (!url) return "";
  if (url.startsWith("https://firebasestorage.googleapis.com/")) {
    return `/api/locket/media?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`;
  }
  return url;
};

export const fetchFriends = async (user, { mode = "backend", refresh = false } = {}) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) return [];
  const res = await fetch(`/api/locket/friends${refresh ? "?refresh=1" : ""}`, {
    headers: authHeaders(user),
  });
  const data = await parseJsonSafe(res);
  return Array.isArray(data.friends) ? data.friends : [];
};

export const fetchFriendRequests = async (user, { mode = "backend" } = {}) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) {
    return { incoming: [], outgoing: [] };
  }
  const res = await fetch("/api/locket/friends/requests", { headers: authHeaders(user) });
  return parseJsonSafe(res);
};

export const lookupFriendByUsername = async (user, username, { mode = "backend" } = {}) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) {
    throw new Error("Tính năng tìm kiếm yêu cầu backend Locket Tuco.");
  }
  const res = await fetch(
    `/api/locket/friends/lookup?username=${encodeURIComponent(username)}`,
    { headers: authHeaders(user) }
  );
  return parseJsonSafe(res);
};

export const sendFriendRequest = async (
  user,
  { uid = null, username = null },
  { mode = "backend" } = {}
) => {
  const res = await fetch("/api/locket/friends/request", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(user) },
    body: JSON.stringify({ uid, username }),
  });
  return parseJsonSafe(res);
};

export const acceptFriendRequest = async (user, uid, { mode = "backend" } = {}) => {
  const res = await fetch("/api/locket/friends/accept", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(user) },
    body: JSON.stringify({ uid }),
  });
  return parseJsonSafe(res);
};

export const removeFriend = async (user, uid, { mode = "backend" } = {}) => {
  const res = await fetch(`/api/locket/friends/${encodeURIComponent(uid)}`, {
    method: "DELETE",
    headers: authHeaders(user),
  });
  return parseJsonSafe(res);
};

export const blockFriend = async (user, uid, unblock = false) => {
  const res = await fetch("/api/locket/friends/block", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(user) },
    body: JSON.stringify({ uid, unblock }),
  });
  return parseJsonSafe(res);
};

export const updateProfile = async (user, { firstName, lastName, birthdate }) => {
  const res = await fetch("/api/locket/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders(user) },
    body: JSON.stringify({ firstName, lastName, birthdate }),
  });
  return parseJsonSafe(res);
};

export const updateAvatar = async (user, file) => {
  const form = new FormData();
  form.append("avatar", file);
  const res = await fetch("/api/locket/profile/avatar", {
    method: "POST",
    headers: authHeaders(user),
    body: form,
  });
  return parseJsonSafe(res);
};

export const fetchRollcall = async (user, { week = null, year = null } = {}) => {
  const params = new URLSearchParams();
  if (week) params.set("week", String(week));
  if (year) params.set("year", String(year));
  const res = await fetch(`/api/locket/rollcall?${params.toString()}`, {
    headers: authHeaders(user),
  });
  return parseJsonSafe(res);
};

export const markMomentViewed = async (user, momentUid) => {
  const res = await fetch(`/api/locket/moments/${encodeURIComponent(momentUid)}/view`, {
    method: "POST",
    headers: authHeaders(user),
  });
  return parseJsonSafe(res);
};

export const fetchMoments = async (
  user,
  { limit = 24, pageToken = null, filteredByUserId = null } = {},
  { mode = "backend" } = {}
) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) {
    return { moments: [], nextPageToken: null };
  }
  const params = new URLSearchParams({ limit: String(limit) });
  if (pageToken) params.set("pageToken", pageToken);
  if (filteredByUserId) params.set("userId", filteredByUserId);
  const res = await fetch(`/api/locket/moments?${params.toString()}`, {
    headers: authHeaders(user),
  });
  return parseJsonSafe(res);
};

export const deleteMoment = async (user, momentUid, { mode = "backend" } = {}) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) {
    return { ok: true };
  }
  const res = await fetch(`/api/locket/moments/${encodeURIComponent(momentUid)}`, {
    method: "DELETE",
    headers: authHeaders(user),
  });
  return parseJsonSafe(res);
};

export const fetchMomentViews = async (user, momentUid, { mode = "backend" } = {}) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) {
    return { count: 0, views: [], reactions: [] };
  }
  const res = await fetch(`/api/locket/moments/${encodeURIComponent(momentUid)}/views`, {
    headers: authHeaders(user),
  });
  return parseJsonSafe(res);
};

export const reactToMoment = async (user, momentUid, reaction, { mode = "backend" } = {}) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) {
    throw new Error("Tính năng thả cảm xúc yêu cầu backend Locket Tuco.");
  }
  const res = await fetch(`/api/locket/moments/${encodeURIComponent(momentUid)}/react`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(user),
    },
    body: JSON.stringify({ reaction }),
  });
  return parseJsonSafe(res);
};

export const commentOnMoment = async (
  user,
  { momentUid, receiverUid, text },
  { mode = "backend" } = {}
) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) {
    throw new Error("Tính năng bình luận yêu cầu backend Locket Tuco.");
  }
  const res = await fetch(`/api/locket/moments/${encodeURIComponent(momentUid)}/comment`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(user),
    },
    body: JSON.stringify({ receiverUid, text }),
  });
  return parseJsonSafe(res);
};

export const fetchConversations = async (user, { mode = "backend" } = {}) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) return [];
  const res = await fetch("/api/locket/conversations", { headers: authHeaders(user) });
  const data = await parseJsonSafe(res);
  return Array.isArray(data.conversations) ? data.conversations : [];
};

export const fetchMessages = async (
  user,
  { conversationId = null, otherUserId = null } = {},
  { mode = "backend" } = {}
) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) return [];
  const params = new URLSearchParams();
  if (conversationId) params.set("conversationId", conversationId);
  if (otherUserId) params.set("otherUserId", otherUserId);
  const res = await fetch(`/api/locket/messages?${params.toString()}`, {
    headers: authHeaders(user),
  });
  const data = await parseJsonSafe(res);
  return Array.isArray(data.messages) ? data.messages : [];
};

export const sendChatMessage = async (
  user,
  { receiverUid, text = "", momentUid = null },
  { mode = "backend" } = {}
) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) {
    throw new Error("Tính năng nhắn tin yêu cầu backend Locket Tuco.");
  }
  const res = await fetch("/api/locket/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(user),
    },
    body: JSON.stringify({ receiverUid, text, momentUid }),
  });
  return parseJsonSafe(res);
};

export const deleteChatMessage = async (
  user,
  { conversationId, messageId },
  { mode = "backend" } = {}
) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) {
    throw new Error("Tính năng thu hồi tin nhắn yêu cầu backend Locket Tuco.");
  }
  const res = await fetch("/api/locket/messages", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(user),
    },
    body: JSON.stringify({ conversationId, messageId }),
  });
  return parseJsonSafe(res);
};

export const reactToChatMessage = async (
  user,
  { conversationId, messageId, emoji },
  { mode = "backend" } = {}
) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) {
    throw new Error("Tính năng thả cảm xúc tin nhắn yêu cầu backend Locket Tuco.");
  }
  const res = await fetch("/api/locket/messages/react", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(user),
    },
    body: JSON.stringify({ conversationId, messageId, emoji }),
  });
  return parseJsonSafe(res);
};

export const markConversationRead = async (
  user,
  { conversationId = null, otherUserId = null },
  { mode = "backend" } = {}
) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) return { ok: true };
  const res = await fetch("/api/locket/conversations/read", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(user),
    },
    body: JSON.stringify({ conversationId, otherUserId }),
  });
  return parseJsonSafe(res);
};

export const uploadMoment = async ({
  file,
  caption,
  overlay,
  recipients = [],
  recipientMode = "all",
  isPrivate = false,
  user,
  mode = "backend",
}) => {
  if (mode === "standalone") {
    return directUploadMoment({
      file,
      caption,
      overlay,
      recipients: isPrivate ? [user.localId] : recipients,
      user,
    });
  }
  const formData = new FormData();
  formData.append("media", file);
  formData.append("userId", user.localId);
  formData.append("idToken", user.idToken);
  formData.append("caption", caption || "");
  formData.append("recipientMode", recipientMode || (isPrivate ? "private" : "all"));
  if (isPrivate) {
    formData.append("isPrivate", "true");
  }
  if (overlay) {
    formData.append("overlay", JSON.stringify(overlay));
  }
  if (!isPrivate && Array.isArray(recipients) && recipients.length > 0) {
    formData.append("recipients", JSON.stringify(recipients));
  }

  const res = await fetch("/api/locket/upload", {
    method: "POST",
    headers: authHeaders(user),
    body: formData,
  });
  return parseJsonSafe(res);
};
