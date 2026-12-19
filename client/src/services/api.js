import { directLogin, directRefresh, directUploadMoment } from "./locketClient.js";

const parseJsonSafe = async (res) => {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Yêu cầu thất bại (${res.status})`);
  }
  return data;
};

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

export const uploadMoment = async ({
  file,
  caption,
  overlay,
  recipients = [],
  user,
  mode = "backend",
}) => {
  if (mode === "standalone") {
    return directUploadMoment({ file, caption, overlay, recipients, user });
  }
  const formData = new FormData();
  formData.append("media", file);
  formData.append("userId", user.localId);
  formData.append("idToken", user.idToken);
  formData.append("caption", caption || "");
  if (overlay) {
    formData.append("overlay", JSON.stringify(overlay));
  }
  if (Array.isArray(recipients) && recipients.length > 0) {
    formData.append("recipients", JSON.stringify(recipients));
  }

  const res = await fetch("/api/locket/upload", {
    method: "POST",
    body: formData,
  });
  return parseJsonSafe(res);
};
