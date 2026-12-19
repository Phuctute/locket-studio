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
    const res = await fetch("./api/health", { signal: controller.signal });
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

export const fetchFriends = async (user, { mode = "backend" } = {}) => {
  if (mode === "standalone" || !user?.idToken || !user?.localId) return [];
  const res = await fetch("/api/locket/friends", { headers: authHeaders(user) });
  const data = await parseJsonSafe(res);
  return Array.isArray(data.friends) ? data.friends : [];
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
  { receiverUid, text },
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
    body: JSON.stringify({ receiverUid, text }),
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
    body: formData,
  });
  return parseJsonSafe(res);
};
