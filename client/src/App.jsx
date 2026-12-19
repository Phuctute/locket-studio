import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Menu,
  Sparkles,
  Trash2,
  User,
  Users,
  Video,
  X,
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
  const [recipientMode, setRecipientMode] = useState("all"); // "all" | "private" | "selected"

  const [uiTheme, setUiTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(UI_THEME_STORAGE_KEY) || "dark";
      return ["dark", "light", "luxury", "valentine"].includes(saved) ? saved : "dark";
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
  const [selectedMoment, setSelectedMoment] = useState(null);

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

  const handleClearCache = () => {
    persistHistory([]);
    saveFriends([]);
    setSelectedFriendUids([]);
    setRecipientMode("all");
    saveUser(null);
    setSelectedMoment(null);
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

  const recipientSummary =
    recipientMode === "private"
      ? "Riêng tư"
      : recipientMode === "selected"
        ? `${selectedFriendUids.length} bạn`
        : "Tất cả";

  const handleSend = async () => {
    if (!file) {
      showToast("error", "Hãy chọn ảnh hoặc chụp trước khi gửi.");
      return;
    }
    if (!user) {
      setLoginOpen(true);
      return;
    }

    const recipients =
      recipientMode === "private"
        ? [user.localId || "demo-user"]
        : recipientMode === "selected"
          ? selectedFriendUids
          : [];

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
      const thumb = await createSmallThumbDataUrl(uploadFile, 320);

      const entry = {
        id: crypto.randomUUID(),
        mediaType: isVideo ? "video" : "image",
        caption: caption.trim(),
        themeLabel: customColors.enabled ? "Tùy chỉnh" : activeTheme.label,
        recipientsLabel: recipientSummary,
        thumb,
        mode: user.isDemo ? "demo" : "live",
        createdAt: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      if (user.isDemo) {
        await new Promise((r) => setTimeout(r, 500));
        persistHistory([entry, ...history].slice(0, 18));
        showToast("success", "Đã mô phỏng gửi (chế độ Demo)!");
      } else {
        const res = await uploadMoment({
          file: uploadFile,
          caption: caption.trim(),
          overlay,
          recipients,
          user,
          mode: runtimeMode,
        });
        persistHistory([entry, ...history].slice(0, 18));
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
      {/* Clean 3-Part Header (Avatar/Login • Recipients • Menu) */}
      <header className="theme-header sticky top-0 z-40 border-b">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-2 px-4 py-3">
          <button
            type="button"
            onClick={() => (user ? saveUser(null) : setLoginOpen(true))}
            title={user ? "Nhấn để đăng xuất" : "Đăng nhập Locket"}
            className="theme-elevated flex h-10 items-center gap-2 rounded-full px-3 text-xs font-semibold transition hover:opacity-85"
          >
            {user ? (
              user.isDemo ? (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  <span className="max-w-[78px] truncate">Demo</span>
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="max-w-[78px] truncate">{user.displayName || user.email}</span>
                </>
              )
            ) : (
              <>
                <User className="h-4 w-4 text-amber-400" />
                <span>Đăng nhập</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              document.getElementById("recipients-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
            className="theme-elevated flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition hover:opacity-85"
          >
            <Users className="h-3.5 w-3.5 text-amber-400" />
            <span>{recipientSummary}</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Mở menu"
            className="theme-elevated flex h-10 w-10 items-center justify-center rounded-full transition hover:opacity-85"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Single-Column Mobile-First Studio */}
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-5">
        <main className="space-y-5">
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
            sending={sending}
            onFilterChange={setFilterId}
            onZoomChange={setZoom}
            onOffsetChange={setOffset}
            onSelectFile={handleSelectFile}
            onClear={handleClearMedia}
            onSend={handleSend}
          />

          <div className="theme-card rounded-3xl p-4 shadow-xl">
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
          </div>
        </main>

        {/* 3-Column History Grid */}
        {history.length > 0 && (
          <section className="mt-7">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="theme-muted flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                <Clock className="h-3.5 w-3.5" />
                Lịch sử ({history.length})
                <ChevronDown className="h-3.5 w-3.5" />
              </h2>
              <button
                type="button"
                onClick={() => persistHistory([])}
                className="theme-muted flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] hover:opacity-80"
              >
                <Trash2 className="h-3 w-3" />
                Xoá
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedMoment(item)}
                  className="theme-elevated group relative aspect-square overflow-hidden rounded-2xl transition hover:opacity-90"
                >
                  {item.thumb ? (
                    <img src={item.thumb} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-black/25">
                      <Video className="h-6 w-6 opacity-70" />
                    </div>
                  )}
                  <span
                    className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${
                      item.mode === "demo" ? "bg-amber-400" : "bg-emerald-400"
                    }`}
                  />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Moment Detail Modal */}
      {selectedMoment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setSelectedMoment(null)}
        >
          <div
            className="theme-card relative w-full max-w-sm rounded-[32px] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedMoment(null)}
              aria-label="Đóng"
              className="absolute right-6 top-6 z-10 rounded-full bg-black/55 p-2 text-white backdrop-blur-md hover:bg-black/75"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative aspect-square w-full overflow-hidden rounded-[26px] bg-black/30">
              {selectedMoment.thumb ? (
                <img
                  src={selectedMoment.thumb}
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
                  <div className="rounded-full bg-black/60 px-4 py-1.5 text-center text-xs font-semibold text-white backdrop-blur-md">
                    {selectedMoment.caption}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between px-1 text-xs">
              <div className="theme-muted flex items-center gap-1.5">
                <span className="font-semibold text-amber-400">
                  {selectedMoment.mode === "demo" ? "Demo" : "Live"}
                </span>
                <span>•</span>
                <span>{selectedMoment.createdAt}</span>
                <span>•</span>
                <span>{selectedMoment.recipientsLabel || "Tất cả"}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  persistHistory(history.filter((h) => h.id !== selectedMoment.id));
                  setSelectedMoment(null);
                }}
                aria-label="Xoá khoảnh khắc"
                className="rounded-full p-2 text-red-400 transition hover:bg-red-500/15"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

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
