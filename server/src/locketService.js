import fsSync from "node:fs";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const {
  LocketClient,
  DeviceProfile,
  SessionManager,
  NoteType,
  ReactionEmoji,
  AuthenticationError,
  LocketAPIError,
  StorageUploadError,
} = require("locket.js");

const loadCaptionPresets = () => {
  try {
    const pkgDir = path.dirname(require.resolve("locket.js"));
    return JSON.parse(fsSync.readFileSync(path.join(pkgDir, "caption_presets.json"), "utf-8"));
  } catch {
    return {};
  }
};
const CAPTION_PRESETS_RAW = loadCaptionPresets();

const deviceCache = new Map();
const friendsCache = new Map();
const FRIENDS_CACHE_TTL_MS = 60 * 1000;

export const OFFICIAL_REACTIONS = Array.isArray(ReactionEmoji?.OFFICIAL_PALETTE)
  ? [...ReactionEmoji.OFFICIAL_PALETTE]
  : ["💛", "💖", "🥰", "😂", "🔥", "💋", "🫶", "❤️", "😍", "💕"];

export const getCaptionPresets = () => {
  return Object.entries(CAPTION_PRESETS_RAW || {}).map(([key, p]) => ({
    key,
    overlayId: p.overlay_id || `caption:${key}`,
    type: p.type || "static_content",
    text: p.text || "",
    icon: p.icon || null,
    colors: Array.isArray(p.colors) ? p.colors : [],
    textColor: p.text_color || "#FFFFFF",
    maxLines: Number(p.max_lines) || 1,
    section: p.section || "General",
  }));
};

const ensureApiKey = () => {
  const apiKey = process.env.LOCKET_FIREBASE_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      "Thiếu LOCKET_FIREBASE_API_KEY trong server/.env. Vui lòng cấu hình khóa hoặc dùng chế độ Demo."
    );
    err.status = 500;
    throw err;
  }
  SessionManager.FIREBASE_API_KEY = apiKey;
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

const mapErrorStatus = (err) => {
  if (err?.status) return err;
  if (err instanceof AuthenticationError) {
    err.status = 401;
  } else if (err instanceof LocketAPIError) {
    err.status = err.statusCode && err.statusCode >= 400 ? err.statusCode : 502;
  } else if (err instanceof StorageUploadError) {
    const match = String(err.message || "").match(/\((\d{3})\)/);
    err.status = match ? Number(match[1]) : 502;
  }
  return err;
};

const getStableDevice = (userId) => {
  if (!userId) return undefined;
  let device = deviceCache.get(userId);
  if (!device) {
    device = new DeviceProfile({
      autoEmulate: true,
      appcheckToken: process.env.LOCKET_APP_CHECK_TOKEN?.trim() || null,
    });
    if (deviceCache.size > 200) deviceCache.clear();
    deviceCache.set(userId, device);
  }
  return device;
};

const getCachedFriendsMap = async (client, userId, forceRefresh = false) => {
  const cached = friendsCache.get(userId);
  if (!forceRefresh && cached && Date.now() - cached.at < FRIENDS_CACHE_TTL_MS) {
    return cached;
  }
  const list = await client.friends.getAllFriends();
  const normalized = (Array.isArray(list) ? list : [])
    .filter((f) => f && f.uid)
    .map((f) => normalizeProfile(f));
  const map = new Map(normalized.map((f) => [f.uid, f]));
  const entry = { list: normalized, map, at: Date.now() };
  if (friendsCache.size > 100) friendsCache.clear();
  friendsCache.set(userId, entry);
  return entry;
};

const invalidateFriendsCache = (userId) => {
  if (userId) friendsCache.delete(userId);
};

const createClient = ({ userId = null, idToken = null, refreshToken = null } = {}) => {
  const envKey = process.env.LOCKET_FIREBASE_API_KEY?.trim();
  if (envKey) SessionManager.FIREBASE_API_KEY = envKey;

  const client = new LocketClient({
    sessionPath: "",
    autoEmulate: true,
    appcheckToken: process.env.LOCKET_APP_CHECK_TOKEN?.trim() || null,
  });

  const stableDevice = getStableDevice(userId);
  if (stableDevice) {
    client.device = stableDevice;
    client.session.device = stableDevice;
  }

  if (userId) client.session.uid = userId;
  if (idToken) {
    client.session.idToken = idToken;
    client.session.expiresAt = Date.now() + 55 * 60 * 1000;
  }
  if (refreshToken) client.session.refreshToken = refreshToken;

  // Stateless server: never write per-user history/chat JSON files to disk
  client.moments.recordPostedMoment = () => {};
  client.chat.recordMessage = () => {};
  client.chat._saveHistory = () => {};
  return client;
};

const normalizeProfile = (raw, fallback = {}) => {
  const first = String(raw?.first_name || "").trim();
  const last = String(raw?.last_name || "").trim();
  const fullName = [first, last].filter(Boolean).join(" ");
  return {
    uid: raw?.uid || fallback.uid || "",
    name: fullName || raw?.username || fallback.displayName || fallback.email?.split("@")[0] || "Bạn bè",
    username: raw?.username || "",
    avatar: raw?.profile_picture_url || fallback.profilePicture || "",
  };
};

export const login = async (email, password) => {
  ensureApiKey();
  const client = createClient();
  try {
    const data = await client.login(email, password);
    let profile = null;
    try {
      profile = await client.user.getProfile(data.localId);
    } catch {
      // Optional profile enrichment
    }
    const normalized = normalizeProfile(profile, {
      uid: data.localId,
      displayName: data.displayName,
      email: data.email,
      profilePicture: data.profilePicture,
    });
    return {
      localId: data.localId,
      email: data.email,
      displayName: normalized.name,
      username: normalized.username,
      profilePicture: normalized.avatar,
      idToken: data.idToken,
      refreshToken: data.refreshToken,
      expiresIn: Number(data.expiresIn) || 3600,
    };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const refreshSession = async (refreshToken) => {
  ensureApiKey();
  const client = createClient({ refreshToken });
  try {
    await client.session.refresh();
    return {
      idToken: client.session.idToken,
      refreshToken: client.session.refreshToken,
      userId: client.session.uid,
      expiresIn: Math.max(60, Math.round((client.session.expiresAt - Date.now()) / 1000)),
    };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

const OVERLAY_PREFIX = {
  time: "🕒 ",
  location: "📍 ",
  music: "🎵 ",
  review: "⭐ ",
  weather: "🌤️ ",
  streak: "🔥 ",
};

const NOTE_TYPE_MAP = {
  standard: NoteType.STANDARD,
  time: NoteType.TIME,
  location: NoteType.LOCATION,
  music: NoteType.MUSIC,
  review: NoteType.REVIEW,
  weather: NoteType.WEATHER,
  streak: NoteType.STREAK,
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

  const overlayId = NOTE_TYPE_MAP[type] ? `caption:${type}` : "caption:standard";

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

const mapOverlayOptions = ({ caption = "", overlay = null } = {}) => {
  const rawText = String(overlay?.text ?? caption ?? "").trim();
  const type = String(overlay?.type || "standard").trim();
  const presetKey = overlay?.presetKey ? String(overlay.presetKey).trim() : null;
  const preset = presetKey ? CAPTION_PRESETS_RAW?.[presetKey] : null;

  if (!rawText && !preset) {
    return { caption: "", noteType: NoteType.STANDARD };
  }

  const isColored = type === "color" || type === "gradient" || type === "streak" || type === "colors";
  let noteType = NOTE_TYPE_MAP[type] || (presetKey ? presetKey : NoteType.STANDARD);
  if (isColored && !NOTE_TYPE_MAP[type] && !presetKey) {
    noteType = NoteType.COLORS || "colors";
  }

  const colors = Array.isArray(overlay?.colors)
    ? overlay.colors
        .slice(0, 4)
        .map((c) => normalizeHexColor(c, null))
        .filter(Boolean)
    : null;
  const textColor = isColored || colors?.length
    ? normalizeHexColor(overlay?.textColor, preset?.text_color || "#FFFFFFE6")
    : overlay?.textColor
      ? normalizeHexColor(overlay.textColor, "#FFFFFFE6")
      : null;

  const icon = overlay?.icon || OVERLAY_PREFIX[type]?.trim() || preset?.icon || null;
  let cleanText = rawText;
  if (icon && cleanText.startsWith(icon)) {
    cleanText = cleanText.slice(icon.length).trim();
  }

  return {
    caption: cleanText || preset?.text || "",
    noteType,
    icon,
    colors: colors && colors.length > 0 ? colors : preset?.colors?.length ? preset.colors : null,
    textColor,
  };
};

const normalizeRecipientArgs = (recipients, isPrivate = false) => {
  if (isPrivate) return { isPrivate: true, recipients: null };
  const list = Array.isArray(recipients)
    ? recipients.map((r) => String(r).trim()).filter(Boolean)
    : [];
  // Pass null (not []) so locket.js computes sent_to_all: true
  return { isPrivate: false, recipients: list.length > 0 ? list : null };
};

export const postImage = async ({
  userId,
  idToken,
  file,
  caption = "",
  overlay = null,
  recipients = [],
  isPrivate = false,
}) => {
  const client = createClient({ userId, idToken });
  try {
    const buffer = await fs.readFile(file.path);
    const ov = mapOverlayOptions({ caption, overlay });
    const target = normalizeRecipientArgs(recipients, isPrivate);
    const result = await client.moments.post({
      image: buffer,
      caption: ov.caption,
      noteType: ov.noteType,
      icon: ov.icon,
      colors: ov.colors,
      textColor: ov.textColor,
      isPrivate: target.isPrivate,
      recipients: target.recipients,
    });
    return {
      mediaType: "image",
      momentId: result?.canonical_uid || result?.id || null,
      thumbnailUrl: result?.thumbnail_url || "",
      result,
    };
  } catch (err) {
    throw mapErrorStatus(err);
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
  isPrivate = false,
}) => {
  const client = createClient({ userId, idToken });
  try {
    const ov = mapOverlayOptions({ caption, overlay });
    const target = normalizeRecipientArgs(recipients, isPrivate);
    const result = await client.moments.post({
      video: file.path,
      caption: ov.caption,
      noteType: ov.noteType,
      icon: ov.icon,
      colors: ov.colors,
      textColor: ov.textColor,
      isPrivate: target.isPrivate,
      recipients: target.recipients,
      autoCompress: true,
    });
    return {
      mediaType: "video",
      momentId: result?.canonical_uid || result?.id || null,
      thumbnailUrl: result?.thumbnail_url || "",
      videoUrl: result?.video_url || "",
      result,
    };
  } catch (err) {
    throw mapErrorStatus(err);
  } finally {
    await safeUnlink(file?.path);
  }
};

export const getFriends = async ({ userId, idToken, refresh = false }) => {
  const client = createClient({ userId, idToken });
  try {
    const { list } = await getCachedFriendsMap(client, userId, refresh);
    return list;
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const getFriendRequests = async ({ userId, idToken }) => {
  const client = createClient({ userId, idToken });
  try {
    const data = await client.friends.getFriendRequests();
    return {
      incoming: (Array.isArray(data?.incoming) ? data.incoming : []).map((f) => normalizeProfile(f)),
      outgoing: (Array.isArray(data?.outgoing) ? data.outgoing : []).map((f) => normalizeProfile(f)),
    };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const lookupUserByUsername = async ({ userId, idToken, username }) => {
  const client = createClient({ userId, idToken });
  try {
    const clean = String(username || "").trim().replace(/^@/, "");
    const profile = await client.user.getProfileByUsername(clean);
    if (!profile || profile.error || !profile.uid) {
      const err = new Error(`Không tìm thấy người dùng @${clean}`);
      err.status = 404;
      throw err;
    }
    return normalizeProfile(profile);
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const sendFriendRequest = async ({ userId, idToken, uid = null, username = null }) => {
  const client = createClient({ userId, idToken });
  try {
    const res = uid
      ? await client.friends.sendRequest(uid)
      : await client.friends.sendRequestByUsername(String(username || "").trim().replace(/^@/, ""));
    return { ok: true, result: res };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const acceptFriendRequest = async ({ userId, idToken, uid }) => {
  const client = createClient({ userId, idToken });
  try {
    const res = await client.friends.acceptRequest(uid);
    invalidateFriendsCache(userId);
    return { ok: true, result: res };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const removeFriend = async ({ userId, idToken, uid }) => {
  const client = createClient({ userId, idToken });
  try {
    await client.friends.remove(uid);
    invalidateFriendsCache(userId);
    return { ok: true };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const blockFriend = async ({ userId, idToken, uid, unblock = false }) => {
  const client = createClient({ userId, idToken });
  try {
    if (unblock) {
      await client.friends.unblock(uid);
    } else {
      await client.friends.block(uid);
      invalidateFriendsCache(userId);
    }
    return { ok: true };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const updateProfile = async ({ userId, idToken, firstName, lastName, birthdate }) => {
  const client = createClient({ userId, idToken });
  try {
    const payload = {};
    if (firstName !== undefined) payload.first_name = String(firstName).trim();
    if (lastName !== undefined) payload.last_name = String(lastName).trim();
    if (birthdate) payload.birthdate = String(birthdate).trim();
    await client.user.updateProfile(payload);
    const refreshed = await client.user.getProfile(userId).catch(() => null);
    return { ok: true, profile: refreshed ? normalizeProfile(refreshed, { uid: userId }) : null };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const updateAvatar = async ({ userId, idToken, file }) => {
  const client = createClient({ userId, idToken });
  try {
    const buffer = await fs.readFile(file.path);
    const res = await client.user.updateAvatar(buffer);
    return {
      ok: true,
      profilePicture: res?.profile_picture_url || "",
      idToken: res?.user?.idToken || null,
      refreshToken: res?.user?.refreshToken || null,
    };
  } catch (err) {
    throw mapErrorStatus(err);
  } finally {
    await safeUnlink(file?.path);
  }
};

export const getRollcall = async ({ userId, idToken, week = null, year = null }) => {
  const client = createClient({ userId, idToken });
  try {
    const data = await client.moments.getRollcallPosts(
      week ? Number(week) : null,
      year ? Number(year) : null,
      "banner"
    );
    return { posts: Array.isArray(data) ? data : data?.posts || [] };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const markMomentViewed = async ({ userId, idToken, momentUid }) => {
  const client = createClient({ userId, idToken });
  try {
    await client.moments.markAsViewed(momentUid);
    return { ok: true };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const getMoments = async ({
  userId,
  idToken,
  limit = 24,
  pageToken = null,
  filteredByUserId = null,
}) => {
  const client = createClient({ userId, idToken });
  try {
    const { moments, nextPageToken } = await client.moments.getMoments({
      limit: Math.max(1, Math.min(Number(limit) || 24, 60)),
      pageToken: pageToken || null,
      filteredByUserId: filteredByUserId || null,
    });
    return {
      moments: (moments || []).map((m) => ({
        id: m.moment_uid,
        userId: m.user_uid || userId,
        mediaType: m.video_url ? "video" : "image",
        thumb: m.thumbnail_url || m.image_url || "",
        imageUrl: m.image_url || m.thumbnail_url || "",
        videoUrl: m.video_url || "",
        caption: m.caption || m.overlays?.[0]?.data?.text || "",
        overlays: Array.isArray(m.overlays) ? m.overlays : [],
        date: m.date || "",
        createdAt: m.date
          ? new Date(m.date).toLocaleString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
              day: "2-digit",
              month: "2-digit",
            })
          : "",
        mode: "live",
        source: "locket",
      })),
      nextPageToken: nextPageToken || null,
    };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const deleteMoment = async ({ userId, idToken, momentUid }) => {
  const client = createClient({ userId, idToken });
  try {
    await client.moments.delete(momentUid);
    return { ok: true };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const getMomentViews = async ({ userId, idToken, momentUid }) => {
  const client = createClient({ userId, idToken });
  try {
    const [data, friendsEntry] = await Promise.all([
      client.moments.getViews(momentUid),
      getCachedFriendsMap(client, userId).catch(() => ({ map: new Map() })),
    ]);
    const peerMap = friendsEntry.map;
    const mapUser = (uid) =>
      peerMap.get(uid) || { uid: uid || "", name: uid ? uid.slice(0, 8) : "Bạn bè", avatar: "" };

    const rawViews = Array.isArray(data?.moment_views) ? data.moment_views : [];
    const views = rawViews.map((v) => {
      const uid = typeof v === "string" ? v : v?.user || v?.user_uid || "";
      return {
        ...mapUser(uid),
        viewedAt: v?.viewed_at || v?.created_at || "",
      };
    });

    const rawReactions = Array.isArray(data?.reactions) ? data.reactions : [];
    const reactions = rawReactions.map((r) => ({
      emoji: r?.emoji || "",
      ...mapUser(r?.sender || ""),
      createdAt: r?.created_at || "",
    }));

    return {
      count: Number(data?.count ?? views.length) || 0,
      views,
      reactions,
    };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const reactToMoment = async ({ userId, idToken, momentUid, reaction = "❤️" }) => {
  const client = createClient({ userId, idToken });
  try {
    await client.moments.react(momentUid, reaction, false);
    return { ok: true, reaction };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const commentOnMoment = async ({ userId, idToken, momentUid, receiverUid, text }) => {
  const client = createClient({ userId, idToken });
  try {
    const res = await client.moments.comment(momentUid, receiverUid, text, false);
    return { ok: true, result: res };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const getConversations = async ({ userId, idToken }) => {
  const client = createClient({ userId, idToken });
  try {
    const [convs, friendsEntry] = await Promise.all([
      client.chat.getConversations(),
      getCachedFriendsMap(client, userId).catch(() => ({ map: new Map() })),
    ]);
    const peerMap = friendsEntry.map;
    return (Array.isArray(convs) ? convs : [])
      .map((c) => {
        const peer = peerMap.get(c.peer_uid) || {
          uid: c.peer_uid || "",
          name: c.peer_uid ? c.peer_uid.slice(0, 8) : "Bạn bè",
          username: "",
          avatar: "",
        };
        const ts = c.latest_message?.timestamp || "";
        return {
          id: c.conversation_id,
          peer,
          unreadCount: c.unread_count || 0,
          isRead: c.is_read !== false,
          otherLastReadAt: c.other_last_read_at || null,
          latestText: c.latest_message?.text || "",
          latestSenderUid: c.latest_message?.sender_uid || "",
          latestTimestamp: ts,
        };
      })
      .sort((a, b) => String(b.latestTimestamp).localeCompare(String(a.latestTimestamp)));
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const getMessages = async ({ userId, idToken, conversationId, otherUserId }) => {
  const client = createClient({ userId, idToken });
  try {
    const msgs = await client.chat.fetchMessagesFromServer({
      conversationId: conversationId || null,
      otherUserId: otherUserId || null,
    });
    return (Array.isArray(msgs) ? msgs : []).map((m) => ({
      id: m.message_id || m.client_token || "",
      conversationId: m.conversation_id,
      senderUid: m.sender_uid,
      isMe: Boolean(m.is_me),
      text: m.text || "",
      reaction: m.reaction || null,
      reactions: Array.isArray(m.reactions) ? m.reactions : [],
      timestamp: m.timestamp || "",
    }));
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const sendMessage = async ({ userId, idToken, receiverUid, text = "", momentUid = null }) => {
  const client = createClient({ userId, idToken });
  try {
    const res = momentUid
      ? await client.chat.sendMoment(receiverUid, momentUid, text || null)
      : await client.chat.sendMessage({ receiverUid, text });
    return {
      ok: true,
      id: res?.msg_id || res?.client_token || "",
      conversationId: res?.conversation_uid || "",
      text,
      isMe: true,
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const deleteChatMessage = async ({ userId, idToken, conversationId, messageId }) => {
  const client = createClient({ userId, idToken });
  try {
    // Stateless server has no local chat history, so UI enforces own-message check
    await client.chat.deleteMessage(conversationId, messageId, false);
    return { ok: true };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const reactToChatMessage = async ({
  userId,
  idToken,
  conversationId,
  messageId,
  emoji = null,
}) => {
  const client = createClient({ userId, idToken });
  try {
    if (emoji) {
      await client.chat.sendReaction(conversationId, messageId, emoji, false);
    } else {
      await client.chat.removeReaction(conversationId, messageId);
    }
    return { ok: true, emoji };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};

export const markConversationRead = async ({
  userId,
  idToken,
  conversationId = null,
  otherUserId = null,
}) => {
  const client = createClient({ userId, idToken });
  try {
    await client.chat.markAsRead({
      conversationUid: conversationId,
      otherUserId,
      sendReadReceipt: true,
    });
    return { ok: true };
  } catch (err) {
    throw mapErrorStatus(err);
  }
};
