import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Heart,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Send,
  Sparkles,
  Trash2,
  Video,
} from "lucide-react";
import LocketPreview from "./components/LocketPreview.jsx";
import LoginModal from "./components/LoginModal.jsx";
import MenuDrawer from "./components/MenuDrawer.jsx";
import OverlayPicker from "./components/OverlayPicker.jsx";
import { OVERLAY_THEMES, getCurrentTimeLabel } from "./constants/themes.js";
import { detectRuntime, uploadMoment } from "./services/api.js";
import { createSmallThumbDataUrl, cropImageToSquareWebp } from "./utils/imageCrop.js";

const USER_STORAGE_KEY = "locket_studio_user";
const HISTORY_STORAGE_KEY = "locket_studio_history";
const API_KEY_STORAGE_KEY = "locket_studio_api_key";
const UI_THEME_STORAGE_KEY = "locket_studio_ui_theme";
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
  const [recipientMode, setRecipientMode] = useState("all"); // "all" | "selected"

  const [uiTheme, setUiTheme] = useState(() => {
    try {
      return localStorage.getItem(UI_THEME_STORAGE_KEY) || "dark";
    } catch {
      return "dark";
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

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [themeId, setThemeId] = useState("gold");
  const [filterId, setFilterId] = useState("none");
  const [customColors, setCustomColors] = useState({
    enabled: false,
    bgStart: "#FFB800",
    bgEnd: "#FF512F",
    text: "#FFFFFF",
  });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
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
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const showToast = (type, message) => setToast({ type, message });

  const saveUser = (nextUser) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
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

  const handleSaveApiKey = (key) => {
    setSavedApiKey(key);
    try {
      localStorage.setItem(API_KEY_STORAGE_KEY, key);
    } catch {
      // Ignore storage errors
    }
    showToast("success", key ? "Đã lưu Locket Firebase API Key!" : "Đã xoá API Key.");
  };

  const handleClearCache = () => {
    setHistory([]);
    saveFriends([]);
    setSelectedFriendUids([]);
    setRecipientMode("all");
    saveUser(null);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
      localStorage.removeItem(FRIENDS_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setSavedApiKey("");
    setMenuOpen(false);
    showToast("success", "Đã xoá cache & lịch sử cục bộ!");
  };

  const pushHistory = (entry) => {
    const next = [entry, ...history].slice(0, 12);
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota exceeded
    }
  };

  const handleSelectFile = (selected) => {
    if (!selected.type.startsWith("image/") && !selected.type.startsWith("video/")) {
      showToast("error", "Chỉ hỗ trợ file ảnh hoặc video.");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      showToast("error", "Dung lượng tối đa là 10MB.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setFilterId("none");
  };

  const handleClearMedia = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl("");
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setFilterId("none");
  };

  const handleSelectTheme = (theme) => {
    setThemeId(theme.id);
    if (theme.id === "time" && !caption.trim()) {
      setCaption(getCurrentTimeLabel());
    }
  };

  const handleAddFriend = (friend) => {
    if (savedFriends.some((f) => f.uid === friend.uid)) {
      if (!selectedFriendUids.includes(friend.uid)) {
        setSelectedFriendUids([...selectedFriendUids, friend.uid]);
      }
      return;
    }
    saveFriends([...savedFriends, friend]);
    setSelectedFriendUids([...selectedFriendUids, friend.uid]);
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

  const handleSend = async () => {
    if (!file) {
      showToast("error", "Hãy chọn ảnh hoặc video trước khi đăng.");
      return;
    }
    if (!user) {
      setLoginOpen(true);
      return;
    }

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
      const recipients = recipientMode === "selected" ? selectedFriendUids : [];
      const thumb = await createSmallThumbDataUrl(uploadFile);

      if (user.isDemo) {
        await new Promise((r) => setTimeout(r, 600));
        pushHistory({
          id: crypto.randomUUID(),
          mediaType: isVideo ? "video" : "image",
          caption: caption.trim(),
          themeLabel: customColors.enabled ? "Tùy chỉnh" : activeTheme.label,
          recipientsLabel:
            recipients.length > 0 ? `${recipients.length} bạn` : "Tất cả",
          thumb,
          mode: "demo",
          createdAt: new Date().toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
        showToast("success", "Đã mô phỏng đăng lên Locket (chế độ Demo)!");
      } else {
        const res = await uploadMoment({
          file: uploadFile,
          caption: caption.trim(),
          overlay,
          recipients,
          user,
          mode: runtimeMode,
        });
        pushHistory({
          id: crypto.randomUUID(),
          mediaType: isVideo ? "video" : "image",
          caption: caption.trim(),
          themeLabel: customColors.enabled ? "Tùy chỉnh" : activeTheme.label,
          recipientsLabel:
            recipients.length > 0 ? `${recipients.length} bạn` : "Tất cả",
          thumb,
          mode: "live",
          createdAt: new Date().toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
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

  return (
    <div className="flex min-h-screen flex-col">
      {/* Sticky Top Navbar (inspired by locket.top) */}
      <header className="theme-header sticky top-0 z-40 border-b">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#FFB800] to-[#FF8A00] text-white shadow-lg shadow-amber-500/25">
              <Heart className="h-4.5 w-4.5 fill-white" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-wide">LOCKET STUDIO</h1>
              <p className="theme-muted text-[10px]">
                {runtimeMode === "backend" ? "Kết nối Local Server" : "Web độc lập • Không cần server"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <div className="theme-elevated hidden items-center gap-1.5 rounded-full py-1 pl-2 pr-3 text-xs sm:flex">
                  {user.isDemo ? (
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  )}
                  <span className="max-w-[110px] truncate">
                    {user.isDemo ? "Demo" : user.displayName || user.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => saveUser(null)}
                  title="Đăng xuất"
                  className="theme-elevated rounded-full p-2 transition hover:opacity-80"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="theme-accent-btn flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition hover:brightness-110"
              >
                <LogIn className="h-3.5 w-3.5" />
                Đăng nhập
              </button>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Mở menu"
              className="theme-elevated rounded-full p-2 transition hover:opacity-80"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-5">
        <main className="theme-card space-y-5 rounded-[32px] p-5 shadow-2xl backdrop-blur-xl">
          <LocketPreview
            file={file}
            previewUrl={previewUrl}
            isVideo={isVideo}
            caption={caption}
            theme={activeTheme}
            customColors={customColors}
            zoom={zoom}
            offset={offset}
            filterId={filterId}
            onFilterChange={setFilterId}
            onZoomChange={setZoom}
            onOffsetChange={setOffset}
            onSelectFile={handleSelectFile}
            onClear={handleClearMedia}
          />

          <OverlayPicker
            caption={caption}
            onCaptionChange={setCaption}
            selectedThemeId={themeId}
            onSelectTheme={handleSelectTheme}
            customColors={customColors}
            onCustomColorsChange={setCustomColors}
            recipientMode={recipientMode}
            onRecipientModeChange={setRecipientMode}
            savedFriends={savedFriends}
            selectedFriendUids={selectedFriendUids}
            onToggleFriend={handleToggleFriend}
            onAddFriend={handleAddFriend}
            onRemoveFriend={handleRemoveFriend}
          />

          <button
            type="button"
            onClick={handleSend}
            disabled={sending || !file}
            className="theme-accent-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {!user ? "Đăng nhập để gửi" : sending ? "Đang xử lý & gửi..." : "Gửi lên Locket"}
          </button>
        </main>

        {/* Recent History */}
        {history.length > 0 && (
          <section className="theme-card mt-6 rounded-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="theme-muted flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                <Clock className="h-3.5 w-3.5" />
                Lịch sử đăng gần đây
              </h2>
              <button
                type="button"
                onClick={() => {
                  setHistory([]);
                  localStorage.removeItem(HISTORY_STORAGE_KEY);
                }}
                className="theme-muted flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] transition hover:opacity-80"
              >
                <Trash2 className="h-3 w-3" />
                Xóa
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="theme-elevated flex items-center gap-3 rounded-2xl p-2.5"
                >
                  {item.thumb ? (
                    <img
                      src={item.thumb}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-black/20">
                      <Video className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">
                      {item.caption || "(Không có chú thích)"}
                    </p>
                    <div className="theme-muted mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span>{item.createdAt}</span>
                      <span>•</span>
                      <span>{item.themeLabel}</span>
                      {item.recipientsLabel && (
                        <>
                          <span>•</span>
                          <span>{item.recipientsLabel}</span>
                        </>
                      )}
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-medium ${
                          item.mode === "demo"
                            ? "bg-amber-500/15 text-amber-400"
                            : "bg-emerald-500/15 text-emerald-400"
                        }`}
                      >
                        {item.mode === "demo" ? "Demo" : "Live"}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Footer with live status indicator */}
        <footer className="theme-muted mt-auto flex flex-col items-center gap-1.5 pb-2 pt-7 text-center text-[11px]">
          <div className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            <span>Sẵn sàng hoạt động</span>
          </div>
          <p>Locket Studio v1.1</p>
        </footer>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
            toast.type === "success"
              ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-200"
              : "border-red-500/40 bg-red-950/90 text-red-200"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 text-red-400" />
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
        savedApiKey={savedApiKey}
        onSaveApiKey={handleSaveApiKey}
        onClearCache={handleClearCache}
      />
    </div>
  );
}
