import { useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Download,
  Eye,
  Home,
  Loader2,
  Lock,
  Menu,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  User,
  Users,
  Video,
  X,
} from "lucide-react";
import ChatView from "./components/ChatView.jsx";
import LocketPreview from "./components/LocketPreview.jsx";
import LoginModal from "./components/LoginModal.jsx";
import MenuDrawer from "./components/MenuDrawer.jsx";
import OverlayPicker from "./components/OverlayPicker.jsx";
import StreakCalendarView from "./components/StreakCalendarView.jsx";
import { OVERLAY_THEMES, getCurrentTimeLabel } from "./constants/themes.js";
import {
  commentOnMoment,
  deleteChatMessage,
  deleteMoment,
  detectRuntime,
  fetchConversations,
  fetchFriends,
  fetchMessages,
  fetchMoments,
  fetchMomentViews,
  markConversationRead,
  reactToChatMessage,
  reactToMoment,
  refreshSession,
  sendChatMessage,
  uploadMoment,
} from "./services/api.js";
import {
  PHOTO_FILTERS,
  createSmallThumbDataUrl,
  cropImageToSquareWebp,
} from "./utils/imageCrop.js";

const USER_STORAGE_KEY = "locket_studio_user";
const HISTORY_STORAGE_KEY = "locket_studio_history";
const API_KEY_STORAGE_KEY = "locket_studio_api_key";
const UI_THEME_STORAGE_KEY = "locket_studio_ui_theme_v21";
const FRIENDS_STORAGE_KEY = "locket_studio_friends";

const readStorage = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export default function App() {
  const [user, setUser] = useState(() => readStorage(USER_STORAGE_KEY, null));
  const [history, setHistory] = useState(() => readStorage(HISTORY_STORAGE_KEY, []));
  const [savedFriends, setSavedFriends] = useState(() => readStorage(FRIENDS_STORAGE_KEY, []));
  const [selectedFriendUids, setSelectedFriendUids] = useState([]);
  const [recipientMode, setRecipientMode] = useState("all"); // "all" | "private" | "selected"
  const [friendName, setFriendName] = useState("");
  const [friendUid, setFriendUid] = useState("");

  // Default to crisp pure-white Light theme matching locket.top/locket
  const [uiTheme, setUiTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(UI_THEME_STORAGE_KEY) || "light";
      return ["light", "dark", "luxury", "valentine"].includes(saved) ? saved : "light";
    } catch {
      return "light";
    }
  });
  const [runtimeMode, setRuntimeMode] = useState("standalone");
  const [apiKeyConfigured, setApiKeyConfigured] = useState(true);
  const [savedApiKey, setSavedApiKey] = useState(() => {
    try {
      return (
        localStorage.getItem(API_KEY_STORAGE_KEY) ||
        import.meta.env.VITE_LOCKET_FIREBASE_API_KEY ||
        ""
      );
    } catch {
      return import.meta.env.VITE_LOCKET_FIREBASE_API_KEY || "";
    }
  });

  const [loginOpen, setLoginOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [recipientsOpen, setRecipientsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("camera"); // "calendar" | "camera" | "chat"
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [liveMoments, setLiveMoments] = useState([]);
  const [momentsLoading, setMomentsLoading] = useState(false);
  const [momentsPageToken, setMomentsPageToken] = useState(null);
  const [myMoments, setMyMoments] = useState([]);
  const [myMomentsLoading, setMyMomentsLoading] = useState(false);
  const [myMomentsPageToken, setMyMomentsPageToken] = useState(null);
  const [historyFilter, setHistoryFilter] = useState("all"); // "all" | "mine"
  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [activeConv, setActiveConv] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatMessagesLoading, setChatMessagesLoading] = useState(false);
  const [selectedMoment, setSelectedMoment] = useState(null);
  const [momentViews, setMomentViews] = useState(null);
  const [momentViewsLoading, setMomentViewsLoading] = useState(false);
  const [momentComment, setMomentComment] = useState("");
  const [momentCommentSending, setMomentCommentSending] = useState(false);
  const isLiveBackend = Boolean(user && !user.isDemo && runtimeMode === "backend");

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [themeId, setThemeId] = useState("standard");
  const [filterId, setFilterId] = useState("none");
  const [customColors, setCustomColors] = useState({
    enabled: false,
    bgStart: "#FFB800",
    bgEnd: "#FF512F",
    text: "#FFFFFF",
  });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [showSendTools, setShowSendTools] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState(null);

  const activeTheme = OVERLAY_THEMES.find((t) => t.id === themeId) || OVERLAY_THEMES[0];
  const isVideo = Boolean(file?.type?.startsWith("video/"));

  useEffect(() => {
    document.documentElement.dataset.uiTheme = uiTheme;
    try {
      localStorage.setItem(UI_THEME_STORAGE_KEY, uiTheme);
    } catch {
      // Ignore storage errors
    }
  }, [uiTheme]);

  useEffect(() => {
    detectRuntime()
      .then((res) => {
        setRuntimeMode(res.mode);
        setApiKeyConfigured(Boolean(res.apiKeyConfigured));
      })
      .catch(() => {
        setRuntimeMode("standalone");
        setApiKeyConfigured(false);
      });
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const showToast = (type, message) => setToast({ type, message });

  const saveUser = (nextUser) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
      setLiveMoments([]);
      setMomentsPageToken(null);
      setMyMoments([]);
      setMyMomentsPageToken(null);
      setConversations([]);
      setActiveConv(null);
      setChatMessages([]);
      setSelectedFriendUids([]);
    }
  };

  const saveFriends = (nextFriends) => {
    setSavedFriends(nextFriends);
    try {
      localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(nextFriends));
    } catch {
      // Ignore storage errors
    }
  };

  const persistHistory = (next) => {
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota exceeded
    }
  };

  const handleSaveApiKey = (key) => {
    setSavedApiKey(key);
    try {
      localStorage.setItem(API_KEY_STORAGE_KEY, key);
    } catch {
      // Ignore storage errors
    }
    showToast("success", key ? "Đã lưu Firebase API Key!" : "Đã xoá API Key.");
  };

  const withAuthRetry = async (fn, currentUser = user) => {
    try {
      return await fn(currentUser);
    } catch (err) {
      if (err?.status === 401 && currentUser?.refreshToken) {
        const refreshed = await refreshSession(currentUser.refreshToken, {
          mode: runtimeMode,
          apiKey: savedApiKey,
        });
        const nextUser = {
          ...currentUser,
          idToken: refreshed.idToken,
          refreshToken: refreshed.refreshToken || currentUser.refreshToken,
        };
        saveUser(nextUser);
        return await fn(nextUser);
      }
      throw err;
    }
  };

  const loadFriends = async (targetUser = user) => {
    if (!targetUser || targetUser.isDemo || runtimeMode !== "backend") return;
    setFriendsLoading(true);
    try {
      const list = await withAuthRetry((u) => fetchFriends(u, { mode: runtimeMode }), targetUser);
      if (list.length > 0) {
        const byUid = new Map(savedFriends.map((f) => [f.uid, f]));
        list.forEach((f) => byUid.set(f.uid, f));
        saveFriends(Array.from(byUid.values()));
      }
    } catch {
      // Keep cached friends on transient error
    } finally {
      setFriendsLoading(false);
    }
  };

  const loadMoments = async ({ append = false, targetUser = user } = {}) => {
    if (!targetUser || targetUser.isDemo || runtimeMode !== "backend") return;
    setMomentsLoading(true);
    try {
      const data = await withAuthRetry(
        (u) =>
          fetchMoments(
            u,
            { limit: 24, pageToken: append ? momentsPageToken : null },
            { mode: runtimeMode }
          ),
        targetUser
      );
      setLiveMoments((prev) => {
        if (!append) return data.moments || [];
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...(data.moments || []).filter((m) => !seen.has(m.id))];
      });
      setMomentsPageToken(data.nextPageToken || null);
    } catch (err) {
      showToast("error", err.message || "Không thể tải lịch sử Locket.");
    } finally {
      setMomentsLoading(false);
    }
  };

  const loadMyMoments = async ({ append = false, targetUser = user } = {}) => {
    if (!targetUser || targetUser.isDemo || runtimeMode !== "backend") return;
    setMyMomentsLoading(true);
    try {
      const data = await withAuthRetry(
        (u) =>
          fetchMoments(
            u,
            {
              limit: 24,
              pageToken: append ? myMomentsPageToken : null,
              filteredByUserId: targetUser.localId,
            },
            { mode: runtimeMode }
          ),
        targetUser
      );
      setMyMoments((prev) => {
        if (!append) return data.moments || [];
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...(data.moments || []).filter((m) => !seen.has(m.id))];
      });
      setMyMomentsPageToken(data.nextPageToken || null);
    } catch (err) {
      showToast("error", err.message || "Không thể tải chuỗi của bạn.");
    } finally {
      setMyMomentsLoading(false);
    }
  };

  const loadConversations = async (targetUser = user) => {
    if (!targetUser || targetUser.isDemo || runtimeMode !== "backend") return;
    setConversationsLoading(true);
    try {
      const list = await withAuthRetry(
        (u) => fetchConversations(u, { mode: runtimeMode }),
        targetUser
      );
      setConversations(list);
    } catch (err) {
      showToast("error", err.message || "Không thể tải hội thoại.");
    } finally {
      setConversationsLoading(false);
    }
  };

  const loadMessagesForConv = async (conv) => {
    setChatMessagesLoading(true);
    try {
      const msgs = await withAuthRetry((u) =>
        fetchMessages(
          u,
          { conversationId: conv.id || null, otherUserId: conv.peer?.uid },
          { mode: runtimeMode }
        )
      );
      setChatMessages(msgs);
    } catch (err) {
      showToast("error", err.message || "Không thể tải tin nhắn.");
    } finally {
      setChatMessagesLoading(false);
    }
  };

  const handleSelectConv = async (conv) => {
    setActiveConv(conv);
    setChatMessages([]);
    await loadMessagesForConv(conv);
    if (conv.isRead === false && isLiveBackend) {
      markConversationRead(
        user,
        { conversationId: conv.id || null, otherUserId: conv.peer?.uid },
        { mode: runtimeMode }
      ).catch(() => {});
      setConversations((prev) =>
        prev.map((c) => (c.id === conv.id ? { ...c, isRead: true, unreadCount: 0 } : c))
      );
    }
  };

  const handleStartChatWithFriend = async (friend) => {
    const existing = conversations.find((c) => c.peer?.uid === friend.uid);
    if (existing) {
      await handleSelectConv(existing);
      return;
    }
    const tempConv = {
      id: "",
      peer: friend,
      unreadCount: 0,
      isRead: true,
      latestText: "",
      latestTimestamp: "",
    };
    setActiveConv(tempConv);
    setChatMessages([]);
    await loadMessagesForConv(tempConv);
  };

  const handleSendChatMessage = async (receiverUid, text) => {
    try {
      const res = await withAuthRetry((u) =>
        sendChatMessage(u, { receiverUid, text }, { mode: runtimeMode })
      );
      const sent = res.message || {
        id: crypto.randomUUID(),
        isMe: true,
        text,
        timestamp: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, sent]);
      if (sent.conversationId && activeConv && !activeConv.id) {
        setActiveConv((prev) => (prev ? { ...prev, id: sent.conversationId } : prev));
      }
      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.peer?.uid === receiverUid);
        if (idx >= 0) {
          return prev.map((c) =>
            c.peer?.uid === receiverUid
              ? { ...c, latestText: text, latestTimestamp: sent.timestamp, isRead: true }
              : c
          );
        }
        return [
          {
            id: sent.conversationId || `temp-${receiverUid}`,
            peer: activeConv?.peer || { uid: receiverUid, name: "Bạn bè", avatar: "" },
            unreadCount: 0,
            isRead: true,
            latestText: text,
            latestTimestamp: sent.timestamp,
          },
          ...prev,
        ];
      });
    } catch (err) {
      showToast("error", err.message || "Không thể gửi tin nhắn.");
    }
  };

  const handleDeleteChatMessage = async (conversationId, messageId) => {
    try {
      await withAuthRetry((u) =>
        deleteChatMessage(u, { conversationId, messageId }, { mode: runtimeMode })
      );
      setChatMessages((prev) => prev.filter((m) => m.id !== messageId));
      showToast("success", "Đã thu hồi tin nhắn!");
    } catch (err) {
      showToast("error", err.message || "Không thể thu hồi tin nhắn.");
    }
  };

  const handleReactChatMessage = async (conversationId, messageId, emoji) => {
    try {
      await withAuthRetry((u) =>
        reactToChatMessage(u, { conversationId, messageId, emoji }, { mode: runtimeMode })
      );
      setChatMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reaction: emoji } : m))
      );
    } catch (err) {
      showToast("error", err.message || "Không thể thả cảm xúc.");
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab !== "chat") setActiveConv(null);
    if (tab === "calendar" && isLiveBackend && myMoments.length === 0) {
      loadMyMoments({ append: false });
    }
    if (tab === "chat" && isLiveBackend && conversations.length === 0) {
      loadConversations();
    }
  };

  const handleOpenMoment = async (moment) => {
    setSelectedMoment(moment);
    setMomentViews(null);
    setMomentComment("");
    if (moment?.source === "locket" && isLiveBackend) {
      setMomentViewsLoading(true);
      try {
        const data = await withAuthRetry((u) =>
          fetchMomentViews(u, moment.id, { mode: runtimeMode })
        );
        setMomentViews(data);
      } catch {
        setMomentViews(null);
      } finally {
        setMomentViewsLoading(false);
      }
    }
  };

  const handleReactMoment = async (moment, emoji) => {
    try {
      await withAuthRetry((u) => reactToMoment(u, moment.id, emoji, { mode: runtimeMode }));
      showToast("success", `Đã thả ${emoji}!`);
      setMomentViews((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          reactions: [
            ...(prev.reactions || []),
            { emoji, name: user?.displayName || "Bạn", uid: user?.localId || "", avatar: user?.profilePicture || "" },
          ],
        };
      });
    } catch (err) {
      showToast("error", err.message || "Không thể thả cảm xúc.");
    }
  };

  const handleCommentMoment = async (e) => {
    e.preventDefault();
    const text = momentComment.trim();
    if (!text || !selectedMoment || momentCommentSending) return;
    setMomentCommentSending(true);
    try {
      await withAuthRetry((u) =>
        commentOnMoment(
          u,
          {
            momentUid: selectedMoment.id,
            receiverUid: selectedMoment.userId || user?.localId,
            text,
          },
          { mode: runtimeMode }
        )
      );
      setMomentComment("");
      showToast("success", "Đã gửi bình luận!");
    } catch (err) {
      showToast("error", err.message || "Không thể gửi bình luận.");
    } finally {
      setMomentCommentSending(false);
    }
  };

  // Sync friend count once when backend mode is detected and user is signed in
  useEffect(() => {
    if (isLiveBackend && savedFriends.length === 0) {
      loadFriends();
    }
  }, [runtimeMode, user?.localId]);

  const handleOpenRecipients = () => {
    setRecipientsOpen(true);
    if (isLiveBackend && savedFriends.length === 0) {
      loadFriends();
    }
  };

  const handleOpenHistory = () => {
    setHistoryOpen(true);
    if (isLiveBackend) {
      loadMoments({ append: false });
      if (myMoments.length === 0) loadMyMoments({ append: false });
    }
  };

  const handleDeleteMoment = async (moment) => {
    if (moment.source === "locket" && isLiveBackend) {
      try {
        await withAuthRetry((u) => deleteMoment(u, moment.id, { mode: runtimeMode }));
        setLiveMoments((prev) => prev.filter((m) => m.id !== moment.id));
        setMyMoments((prev) => prev.filter((m) => m.id !== moment.id));
        setSelectedMoment(null);
        showToast("success", "Đã xoá khoảnh khắc trên Locket!");
      } catch (err) {
        showToast("error", err.message || "Không thể xoá khoảnh khắc.");
      }
      return;
    }
    persistHistory(history.filter((h) => h.id !== moment.id));
    setSelectedMoment(null);
  };

  const handleClearCache = () => {
    persistHistory([]);
    saveFriends([]);
    setLiveMoments([]);
    setMomentsPageToken(null);
    setSelectedFriendUids([]);
    setRecipientMode("all");
    saveUser(null);
    setSelectedMoment(null);
    setHistoryOpen(false);
    try {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setSavedApiKey("");
    setMenuOpen(false);
    showToast("success", "Đã xoá cache & lịch sử cục bộ!");
  };

  const handleSelectFile = (selected) => {
    if (!selected.type.startsWith("image/") && !selected.type.startsWith("video/")) {
      showToast("error", "Chỉ hỗ trợ file ảnh hoặc video.");
      return;
    }
    if (selected.size > 15 * 1024 * 1024) {
      showToast("error", "Dung lượng tối đa là 15MB (video sẽ tự nén về dưới 6MB).");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setFilterId("none");
    setShowSendTools(false);
  };

  const handleClearMedia = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl("");
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setFilterId("none");
    setShowSendTools(false);
  };

  const handleDownloadPreview = async () => {
    if (!file) return;
    try {
      const target = isVideo
        ? file
        : await cropImageToSquareWebp(file, {
            zoom,
            offsetX: offset.x,
            offsetY: offset.y,
            filter: filterId,
          });
      const url = URL.createObjectURL(target);
      const a = document.createElement("a");
      a.href = url;
      a.download = `locket-tuco-${Date.now()}.${isVideo ? "mp4" : "webp"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      showToast("error", "Không thể tải file về máy.");
    }
  };

  const handleQuickFriendToggle = (uid) => {
    const next = selectedFriendUids.includes(uid)
      ? selectedFriendUids.filter((id) => id !== uid)
      : [...selectedFriendUids, uid];
    setSelectedFriendUids(next);
    setRecipientMode(next.length > 0 ? "selected" : "all");
  };

  const handleSelectTheme = (theme) => {
    setThemeId(theme.id);
    if (theme.id === "time" && !caption.trim()) {
      setCaption(getCurrentTimeLabel());
    }
  };

  const handleAddFriendSubmit = (e) => {
    e.preventDefault();
    const uid = friendUid.trim();
    if (!uid) return;
    const friend = { uid, name: friendName.trim() || uid.slice(0, 8) };
    if (!savedFriends.some((f) => f.uid === uid)) {
      saveFriends([...savedFriends, friend]);
    }
    if (!selectedFriendUids.includes(uid)) {
      setSelectedFriendUids([...selectedFriendUids, uid]);
    }
    setRecipientMode("selected");
    setFriendName("");
    setFriendUid("");
  };

  const handleToggleFriend = (uid) => {
    setSelectedFriendUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleRemoveFriend = (uid) => {
    saveFriends(savedFriends.filter((f) => f.uid !== uid));
    setSelectedFriendUids((prev) => prev.filter((id) => id !== uid));
  };

  const buildOverlayPayload = () => {
    const text = caption.trim();
    if (!text) return null;
    if (customColors.enabled) {
      return {
        type: "gradient",
        text,
        textColor: customColors.text,
        colors: [customColors.bgStart, customColors.bgEnd],
      };
    }
    return {
      type: activeTheme.type,
      text,
      textColor: activeTheme.textColor,
      colors: activeTheme.colors,
    };
  };

  const recipientLabel =
    recipientMode === "private"
      ? "Riêng tư"
      : recipientMode === "selected" && selectedFriendUids.length > 0
        ? `${selectedFriendUids.length} người bạn`
        : savedFriends.length > 0
          ? `${savedFriends.length} người bạn`
          : "Tất cả bạn bè";

  const handleSend = async () => {
    if (!file) {
      showToast("error", "Hãy chọn ảnh hoặc chụp trước khi gửi.");
      return;
    }
    if (!user) {
      setLoginOpen(true);
      return;
    }

    const isPrivate = recipientMode === "private";
    const recipients = recipientMode === "selected" ? selectedFriendUids : [];

    setSending(true);
    try {
      const uploadFile = isVideo
        ? file
        : await cropImageToSquareWebp(file, {
            zoom,
            offsetX: offset.x,
            offsetY: offset.y,
            filter: filterId,
          });
      const overlay = buildOverlayPayload();
      const thumb = await createSmallThumbDataUrl(uploadFile, 360);

      const entry = {
        id: crypto.randomUUID(),
        userId: user.localId,
        mediaType: isVideo ? "video" : "image",
        caption: caption.trim(),
        themeLabel: customColors.enabled ? "Tùy chỉnh" : activeTheme.label,
        recipientsLabel: recipientLabel,
        thumb,
        mode: user.isDemo ? "demo" : "live",
        date: new Date().toISOString(),
        createdAt: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      if (user.isDemo) {
        await new Promise((r) => setTimeout(r, 450));
        persistHistory([entry, ...history].slice(0, 24));
        showToast("success", "Đã mô phỏng gửi (chế độ Demo)!");
      } else {
        const res = await withAuthRetry((u) =>
          uploadMoment({
            file: uploadFile,
            caption: caption.trim(),
            overlay,
            recipients,
            isPrivate,
            user: u,
            mode: runtimeMode,
          })
        );
        const createdEntry = {
          ...entry,
          id: res.momentId || entry.id,
          thumb: res.thumbnailUrl || entry.thumb,
          imageUrl: res.thumbnailUrl || "",
          videoUrl: res.videoUrl || "",
          source: res.momentId ? "locket" : "local",
        };
        persistHistory([createdEntry, ...history].slice(0, 24));
        if (runtimeMode === "backend") {
          setLiveMoments((prev) => [createdEntry, ...prev]);
          setMyMoments((prev) => [createdEntry, ...prev]);
        }
        showToast("success", res.message || "Đăng thành công lên Locket!");
      }

      handleClearMedia();
      setCaption("");
    } catch (err) {
      showToast("error", err.message || "Không thể đăng bài. Vui lòng thử lại.");
    } finally {
      setSending(false);
    }
  };

  const isSendScreen = Boolean(previewUrl && activeTab === "camera");

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Header — switches to clean "Gửi đến..." with download icon on post-capture Send screen */}
      {isSendScreen ? (
        <header className="theme-header flex w-full items-center justify-between px-4 py-3 sm:px-6">
          <div className="h-10 w-10" aria-hidden="true" />
          <h1 className="font-display text-xl font-bold tracking-tight">Gửi đến...</h1>
          <button
            type="button"
            onClick={handleDownloadPreview}
            aria-label="Tải về"
            title="Tải ảnh / video về máy"
            className="flex h-10 w-10 items-center justify-center rounded-full transition hover:opacity-70"
          >
            <Download className="h-6 w-6 stroke-[2]" />
          </button>
        </header>
      ) : (
        <header className="theme-header flex w-full items-center justify-between px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => (user ? handleTabChange("calendar") : setLoginOpen(true))}
            title={user ? `${user.displayName || user.email} (xem lịch chuỗi)` : "Đăng nhập Locket Tuco"}
            className="theme-pill flex h-10 w-10 items-center justify-center overflow-hidden rounded-full ring-2 ring-[#FFD233]/70 transition hover:opacity-85"
          >
            {user ? (
              user.isDemo ? (
                <Sparkles className="h-4 w-4 text-amber-500" />
              ) : user.profilePicture ? (
                <img
                  src={user.profilePicture}
                  alt={user.displayName || "Avatar"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-display text-sm font-bold">
                  {(user.displayName || user.email || "L")[0].toUpperCase()}
                </span>
              )
            ) : (
              <User className="h-4 w-4 opacity-75" />
            )}
          </button>

          <button
            type="button"
            onClick={handleOpenRecipients}
            className="theme-pill flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition hover:opacity-85"
          >
            <Users className="h-4 w-4" />
            <span>{recipientLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Mở menu"
            className="theme-pill flex h-10 w-10 items-center justify-center rounded-full transition hover:opacity-85"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>
      )}

      {/* Main View by Bottom Tab */}
      {activeTab === "calendar" ? (
        <StreakCalendarView
          user={user}
          moments={isLiveBackend ? myMoments : history}
          loading={myMomentsLoading}
          hasMore={Boolean(isLiveBackend && myMomentsPageToken)}
          onLoadMore={() => loadMyMoments({ append: true })}
          onRefresh={() => loadMyMoments({ append: false })}
          onSelectMoment={handleOpenMoment}
          onOpenLogin={() => setLoginOpen(true)}
        />
      ) : activeTab === "chat" ? (
        <ChatView
          user={user}
          friends={savedFriends}
          conversations={conversations}
          activeConv={activeConv}
          messages={chatMessages}
          loading={conversationsLoading}
          messagesLoading={chatMessagesLoading}
          onRefresh={() => loadConversations()}
          onRefreshMessages={loadMessagesForConv}
          onSelectConv={handleSelectConv}
          onStartChatWithFriend={handleStartChatWithFriend}
          onBack={() => setActiveConv(null)}
          onSendMessage={handleSendChatMessage}
          onDeleteMessage={handleDeleteChatMessage}
          onReactMessage={handleReactChatMessage}
          onOpenLogin={() => setLoginOpen(true)}
        />
      ) : (
        <main
          className={`flex flex-1 flex-col items-center px-4 pt-1 ${
            previewUrl ? "justify-start pb-6" : "justify-center pb-24"
          }`}
        >
          <LocketPreview
            previewUrl={previewUrl}
            isVideo={isVideo}
            caption={caption}
            theme={activeTheme}
            customColors={customColors}
            zoom={zoom}
            offset={offset}
            filterId={filterId}
            sending={sending}
            showTools={showSendTools}
            onToggleTools={() => setShowSendTools((v) => !v)}
            onCaptionChange={setCaption}
            onFilterChange={setFilterId}
            onZoomChange={setZoom}
            onOffsetChange={setOffset}
            onSelectFile={handleSelectFile}
            onClear={handleClearMedia}
            onSend={handleSend}
          />

          {previewUrl ? (
            <div className="mt-4 flex w-full max-w-[420px] flex-col gap-4">
              {/* Optional styling & filter panel — toggled by the Sparkles button */}
              {showSendTools && (
                <div className="space-y-3">
                  {!isVideo && (
                    <div className="no-scrollbar flex items-center justify-center gap-1.5 overflow-x-auto pb-0.5">
                      {PHOTO_FILTERS.map((f) => {
                        const active = filterId === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFilterId(f.id)}
                            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                              active ? "theme-accent-btn" : "theme-pill theme-muted hover:opacity-85"
                            }`}
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <OverlayPicker
                    caption={caption}
                    onCaptionChange={setCaption}
                    selectedThemeId={themeId}
                    onSelectTheme={handleSelectTheme}
                    customColors={customColors}
                    onCustomColorsChange={setCustomColors}
                    showCaptionInput={false}
                  />
                </div>
              )}

              {/* Inline horizontal recipient picker — matches locket-dio.com/locket */}
              <div className="no-scrollbar flex items-start justify-start gap-3 overflow-x-auto px-1 pb-1 sm:justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setRecipientMode("private");
                    setSelectedFriendUids([]);
                  }}
                  className="flex shrink-0 flex-col items-center gap-1.5"
                >
                  <span
                    className={`flex h-14 w-14 items-center justify-center rounded-full border-2 p-0.5 transition ${
                      recipientMode === "private" ? "border-[#FFD233]" : "border-zinc-300/80"
                    }`}
                  >
                    <span className="theme-pill flex h-full w-full items-center justify-center rounded-full">
                      <Lock className="h-5 w-5 opacity-75" />
                    </span>
                  </span>
                  <span className="max-w-[60px] truncate text-[11px] font-medium">Riêng tư</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRecipientMode("all");
                    setSelectedFriendUids([]);
                  }}
                  className="flex shrink-0 flex-col items-center gap-1.5"
                >
                  <span
                    className={`flex h-14 w-14 items-center justify-center rounded-full border-2 p-0.5 transition ${
                      recipientMode === "all" ? "border-[#FFD233]" : "border-zinc-300/80"
                    }`}
                  >
                    <span className="theme-pill flex h-full w-full items-center justify-center rounded-full">
                      <Users className="h-5 w-5" />
                    </span>
                  </span>
                  <span className="max-w-[60px] truncate text-[11px] font-medium">Tất cả</span>
                </button>

                {savedFriends.map((f) => {
                  const selected =
                    recipientMode === "selected" && selectedFriendUids.includes(f.uid);
                  const shortName = (f.name || "").trim().split(/\s+/).slice(-2).join(" ") || "Bạn";
                  return (
                    <button
                      key={f.uid}
                      type="button"
                      onClick={() => handleQuickFriendToggle(f.uid)}
                      className="flex shrink-0 flex-col items-center gap-1.5"
                    >
                      <span
                        className={`flex h-14 w-14 items-center justify-center rounded-full border-2 p-0.5 transition ${
                          selected ? "border-[#FFD233]" : "border-zinc-300/70"
                        }`}
                      >
                        {f.avatar ? (
                          <img
                            src={f.avatar}
                            alt={f.name}
                            className="h-full w-full rounded-full object-cover"
                          />
                        ) : (
                          <span className="theme-pill flex h-full w-full items-center justify-center rounded-full text-sm font-bold">
                            {(f.name || "B")[0].toUpperCase()}
                          </span>
                        )}
                      </span>
                      <span className="max-w-[64px] truncate text-[11px] font-medium">
                        {shortName}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={handleOpenRecipients}
                  className="flex shrink-0 flex-col items-center gap-1.5"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-zinc-300/80 p-0.5 transition hover:opacity-80">
                    <span className="theme-pill flex h-full w-full items-center justify-center rounded-full">
                      <Plus className="h-5 w-5 opacity-75" />
                    </span>
                  </span>
                  <span className="max-w-[60px] truncate text-[11px] font-medium">Khác</span>
                </button>
              </div>

              <p className="theme-muted pr-1 text-right text-[11px]">© Locket Tuco</p>
            </div>
          ) : (
            /* Bottom "Lịch sử ⌄" trigger — matches locket-dio.com/locket */
            <button
              type="button"
              onClick={handleOpenHistory}
              className="mt-5 flex flex-col items-center gap-0.5 text-sm font-semibold transition hover:opacity-70"
            >
              <span>
                Lịch sử
                {(isLiveBackend ? liveMoments.length : history.length) > 0
                  ? ` (${isLiveBackend ? liveMoments.length : history.length})`
                  : ""}
              </span>
              <ChevronDown className="h-5 w-5" />
            </button>
          )}
        </main>
      )}

      {/* Floating 3-Tab Bottom Navigation Pill */}
      {!previewUrl && (
        <nav
          aria-label="Điều hướng chính"
          className="theme-pill fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full p-1.5 shadow-lg shadow-black/10"
        >
          {[
            { id: "calendar", label: "Lịch chuỗi", Icon: CalendarDays },
            { id: "camera", label: "Camera", Icon: Home },
            { id: "chat", label: "Tin nhắn", Icon: MessageCircle },
          ].map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTabChange(id)}
                aria-label={label}
                title={label}
                className={`flex h-11 w-14 items-center justify-center rounded-full transition ${
                  active ? "shadow-sm" : "theme-muted hover:opacity-80"
                }`}
                style={
                  active
                    ? { backgroundColor: "var(--bg-card)", color: "#F59E0B" }
                    : undefined
                }
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.4]" : "stroke-[2]"}`} />
              </button>
            );
          })}
        </nav>
      )}

      {/* Recipients Bottom Sheet ("Gửi đến...") */}
      {recipientsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setRecipientsOpen(false)}
        >
          <div
            className="theme-card w-full max-w-md rounded-t-[28px] p-5 shadow-2xl sm:rounded-[28px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Gửi đến...</h2>
              <button
                type="button"
                onClick={() => setRecipientsOpen(false)}
                className="theme-pill rounded-full p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-3 gap-2 text-xs font-semibold">
              {[
                { id: "all", label: "Tất cả" },
                { id: "private", label: "Riêng tư" },
                { id: "selected", label: `Chọn bạn` },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRecipientMode(opt.id)}
                  className={`rounded-2xl py-2.5 transition ${
                    recipientMode === opt.id ? "theme-accent-btn" : "theme-pill theme-muted"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {recipientMode === "selected" && (
              <div className="space-y-3 border-t pt-3" style={{ borderColor: "var(--border-color)" }}>
                {isLiveBackend && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="theme-muted">
                      {friendsLoading
                        ? "Đang tải bạn bè từ Locket..."
                        : `Bạn bè (${savedFriends.length})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => loadFriends()}
                      disabled={friendsLoading}
                      className="inline-flex items-center gap-1 font-semibold hover:opacity-75 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${friendsLoading ? "animate-spin" : ""}`} />
                      Đồng bộ
                    </button>
                  </div>
                )}
                {savedFriends.length > 0 ? (
                  <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
                    {savedFriends.map((f) => {
                      const active = selectedFriendUids.includes(f.uid);
                      return (
                        <span
                          key={f.uid}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium ${
                            active ? "theme-accent-btn" : "theme-pill"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleFriend(f.uid)}
                            className="inline-flex items-center gap-1.5"
                          >
                            {f.avatar ? (
                              <img
                                src={f.avatar}
                                alt=""
                                className="h-4 w-4 rounded-full object-cover"
                              />
                            ) : null}
                            <span>{f.name}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveFriend(f.uid)}
                            className="opacity-70 hover:opacity-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <p className="theme-muted text-xs">
                    {friendsLoading
                      ? "Đang tải danh sách bạn bè..."
                      : "Chưa có bạn nào. Nhấn Đồng bộ hoặc thêm UID bên dưới:"}
                  </p>
                )}

                <form onSubmit={handleAddFriendSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={friendName}
                    onChange={(e) => setFriendName(e.target.value)}
                    placeholder="Tên"
                    className="theme-input w-24 rounded-xl px-3 py-2 text-xs outline-none"
                  />
                  <input
                    type="text"
                    value={friendUid}
                    onChange={(e) => setFriendUid(e.target.value)}
                    placeholder="UID bạn bè"
                    className="theme-input flex-1 rounded-xl px-3 py-2 text-xs outline-none"
                  />
                  <button
                    type="submit"
                    className="theme-accent-btn inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Thêm
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full-Screen History Overlay Sheet (3-column grid) */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto"
          style={{ backgroundColor: "var(--bg-page)" }}
        >
          <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 py-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">
                {isLiveBackend ? "Lịch sử Locket" : "Lịch sử"}
              </h2>
              <div className="flex items-center gap-2">
                {isLiveBackend ? (
                  <button
                    type="button"
                    onClick={() => loadMoments({ append: false })}
                    disabled={momentsLoading}
                    className="theme-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition hover:opacity-80 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${momentsLoading ? "animate-spin" : ""}`} />
                    Làm mới
                  </button>
                ) : (
                  history.length > 0 && (
                    <button
                      type="button"
                      onClick={() => persistHistory([])}
                      className="rounded-full bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/25"
                    >
                      Xoá cache
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="theme-pill rounded-full p-2"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {isLiveBackend && (
              <div className="mb-3 grid grid-cols-2 gap-2 text-xs font-semibold">
                {[
                  { id: "all", label: "Tất cả" },
                  { id: "mine", label: "Của tôi" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setHistoryFilter(opt.id);
                      if (opt.id === "mine" && myMoments.length === 0) {
                        loadMyMoments({ append: false });
                      }
                    }}
                    className={`rounded-2xl py-2 transition ${
                      historyFilter === opt.id ? "theme-accent-btn" : "theme-pill theme-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {(() => {
              const isMine = isLiveBackend && historyFilter === "mine";
              const items = isLiveBackend ? (isMine ? myMoments : liveMoments) : history;
              const isLoading = isMine ? myMomentsLoading : momentsLoading;
              const nextToken = isMine ? myMomentsPageToken : momentsPageToken;
              if (isLoading && items.length === 0) {
                return (
                  <div className="theme-muted flex flex-1 flex-col items-center justify-center gap-2 text-sm">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <p>Đang tải khoảnh khắc từ Locket...</p>
                  </div>
                );
              }
              if (items.length === 0) {
                return (
                  <div className="theme-muted flex flex-1 flex-col items-center justify-center gap-2 text-center text-sm">
                    <p>Chưa có ảnh hoặc video nào được đăng.</p>
                  </div>
                );
              }
              return (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleOpenMoment(item)}
                        className="theme-pill relative aspect-square overflow-hidden rounded-2xl transition hover:opacity-90"
                      >
                        {item.thumb ? (
                          <img src={item.thumb} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Video className="h-6 w-6 opacity-60" />
                          </div>
                        )}
                        {item.mediaType === "video" && (
                          <span className="absolute left-1.5 top-1.5 rounded-full bg-black/55 p-1 text-white">
                            <Video className="h-3 w-3" />
                          </span>
                        )}
                        <span
                          className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${
                            item.mode === "demo" ? "bg-amber-400" : "bg-emerald-400"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  {isLiveBackend && nextToken && (
                    <button
                      type="button"
                      onClick={() =>
                        isMine
                          ? loadMyMoments({ append: true })
                          : loadMoments({ append: true })
                      }
                      disabled={isLoading}
                      className="theme-pill mx-auto mt-4 rounded-full px-5 py-2 text-xs font-semibold transition hover:opacity-85 disabled:opacity-50"
                    >
                      {isLoading ? "Đang tải..." : "Tải thêm"}
                    </button>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Moment Detail Modal */}
      {selectedMoment && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setSelectedMoment(null)}
        >
          <div
            className="theme-card relative w-full max-w-sm rounded-[36px] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedMoment(null)}
              aria-label="Đóng"
              className="absolute right-6 top-6 z-10 rounded-full bg-black/50 p-2 text-white backdrop-blur-md hover:bg-black/75"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative aspect-square w-full overflow-hidden rounded-[28px] bg-black/20">
              {selectedMoment.videoUrl ? (
                <video
                  src={selectedMoment.videoUrl}
                  poster={selectedMoment.thumb}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : selectedMoment.imageUrl || selectedMoment.thumb ? (
                <img
                  src={selectedMoment.imageUrl || selectedMoment.thumb}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Video className="h-12 w-12 opacity-60" />
                </div>
              )}
              {selectedMoment.caption && (
                <div className="absolute inset-x-4 bottom-4 flex justify-center">
                  <div className="rounded-full bg-black/55 px-4 py-1.5 text-center text-xs font-semibold text-white backdrop-blur-md">
                    {selectedMoment.caption}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between px-1 text-xs">
              <div className="theme-muted flex items-center gap-1.5">
                <span className="font-semibold text-amber-500">
                  {selectedMoment.mode === "demo" ? "Demo" : "Live"}
                </span>
                <span>·</span>
                <span>{selectedMoment.createdAt}</span>
                {momentViews && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      {momentViews.count}
                    </span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1">
                {(selectedMoment.videoUrl || selectedMoment.imageUrl || selectedMoment.thumb) && (
                  <a
                    href={selectedMoment.videoUrl || selectedMoment.imageUrl || selectedMoment.thumb}
                    download={`locket-tuco-${selectedMoment.id}.${selectedMoment.videoUrl ? "mp4" : "webp"}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Tải về"
                    title="Tải về"
                    className="rounded-full p-2 transition hover:bg-black/10"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteMoment(selectedMoment)}
                  aria-label="Xoá khoảnh khắc"
                  title={selectedMoment.source === "locket" ? "Xoá trên Locket" : "Xoá khỏi lịch sử"}
                  className="rounded-full p-2 text-rose-500 transition hover:bg-rose-500/15"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Live Reactions & Comment Bar */}
            {selectedMoment.source === "locket" && isLiveBackend && (
              <div className="mt-2 space-y-2 border-t pt-2.5" style={{ borderColor: "var(--border-color)" }}>
                {momentViewsLoading ? (
                  <p className="theme-muted text-center text-[11px]">Đang tải lượt xem & cảm xúc...</p>
                ) : (
                  momentViews &&
                  (momentViews.reactions?.length > 0 || momentViews.views?.length > 0) && (
                    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
                      {(momentViews.reactions || []).slice(0, 8).map((r, i) => (
                        <span
                          key={`${r.uid}-${i}`}
                          className="theme-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5"
                          title={r.name}
                        >
                          <span>{r.emoji}</span>
                          <span className="max-w-[60px] truncate">{r.name}</span>
                        </span>
                      ))}
                      {(momentViews.reactions || []).length === 0 &&
                        (momentViews.views || []).slice(0, 6).map((v) => (
                          <span key={v.uid} className="theme-pill shrink-0 rounded-full px-2 py-0.5">
                            {v.name}
                          </span>
                        ))}
                    </div>
                  )
                )}

                <div className="flex items-center justify-center gap-1.5">
                  {["💛", "🔥", "😍", "😂", "💕", "❤️"].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleReactMoment(selectedMoment, emoji)}
                      className="theme-pill rounded-full px-2.5 py-1 text-base transition hover:scale-110 active:scale-95"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleCommentMoment} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={momentComment}
                    onChange={(e) => setMomentComment(e.target.value)}
                    placeholder="Gửi bình luận / trả lời..."
                    className="theme-input flex-1 rounded-full px-3.5 py-2 text-xs outline-none focus:ring-2 focus:ring-amber-400/50"
                  />
                  <button
                    type="submit"
                    disabled={momentCommentSending || !momentComment.trim()}
                    aria-label="Gửi bình luận"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFD233] text-zinc-950 transition hover:brightness-95 disabled:opacity-50"
                  >
                    {momentCommentSending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
            toast.type === "success"
              ? "bg-emerald-600 text-white"
              : "bg-rose-600 text-white"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          {toast.message}
        </div>
      )}

      <LoginModal
        open={loginOpen}
        mode={runtimeMode}
        apiKeyConfigured={apiKeyConfigured}
        savedApiKey={savedApiKey}
        onSaveApiKey={handleSaveApiKey}
        onClose={() => setLoginOpen(false)}
        onSuccess={(u) => {
          saveUser(u);
          showToast("success", "Đăng nhập Locket thành công!");
          if (runtimeMode === "backend") {
            loadFriends(u);
          }
        }}
        onDemo={() => {
          saveUser({
            localId: "demo-user",
            email: "demo@locket.studio",
            displayName: "Demo User",
            idToken: "demo-token",
            isDemo: true,
          });
          showToast("success", "Đã bật chế độ Demo!");
        }}
      />

      <MenuDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        uiTheme={uiTheme}
        onSelectUiTheme={setUiTheme}
        runtimeMode={runtimeMode}
        user={user}
        onLogout={() => {
          saveUser(null);
          setActiveTab("camera");
          showToast("success", "Đã đăng xuất.");
        }}
        savedApiKey={savedApiKey}
        onSaveApiKey={handleSaveApiKey}
        onClearCache={handleClearCache}
      />
    </div>
  );
}
