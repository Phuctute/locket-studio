import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  LogOut,
  Send,
  Sparkles,
  Trash2,
  Video,
  AlertCircle,
} from "lucide-react";
import LocketPreview from "./components/LocketPreview.jsx";
import LoginModal from "./components/LoginModal.jsx";
import OverlayPicker from "./components/OverlayPicker.jsx";
import { OVERLAY_THEMES, getCurrentTimeLabel } from "./constants/themes.js";
import { detectRuntime, uploadMoment } from "./services/api.js";
import { createSmallThumbDataUrl, cropImageToSquareWebp } from "./utils/imageCrop.js";

const USER_STORAGE_KEY = "locket_studio_user";
const HISTORY_STORAGE_KEY = "locket_studio_history";
const API_KEY_STORAGE_KEY = "locket_studio_api_key";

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
  const [runtimeMode, setRuntimeMode] = useState("standalone");
  const [apiKeyConfigured, setApiKeyConfigured] = useState(true);
  const [savedApiKey, setSavedApiKey] = useState(() => {
    try {
      return localStorage.getItem(API_KEY_STORAGE_KEY) || import.meta.env.VITE_LOCKET_FIREBASE_API_KEY || "";
    } catch {
      return import.meta.env.VITE_LOCKET_FIREBASE_API_KEY || "";
    }
  });
  const [loginOpen, setLoginOpen] = useState(false);

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [themeId, setThemeId] = useState("gold");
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

  const pushHistory = (entry) => {
    const next = [entry, ...history].slice(0, 12);
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota exceeded if thumbnails fill localStorage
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
  };

  const handleClearMedia = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl("");
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleSelectTheme = (theme) => {
    setThemeId(theme.id);
    if (theme.id === "time" && !caption.trim()) {
      setCaption(getCurrentTimeLabel());
    }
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
        : await cropImageToSquareWebp(file, { zoom, offsetX: offset.x, offsetY: offset.y });
      const overlay = buildOverlayPayload();
      const thumb = await createSmallThumbDataUrl(uploadFile);

      if (user.isDemo) {
        await new Promise((r) => setTimeout(r, 600));
        pushHistory({
          id: crypto.randomUUID(),
          mediaType: isVideo ? "video" : "image",
          caption: caption.trim(),
          themeLabel: customColors.enabled ? "Tùy chỉnh" : activeTheme.label,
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
          user,
          mode: runtimeMode,
        });
        pushHistory({
          id: crypto.randomUUID(),
          mediaType: isVideo ? "video" : "image",
          caption: caption.trim(),
          themeLabel: customColors.enabled ? "Tùy chỉnh" : activeTheme.label,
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
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 py-5">
      {/* Header */}
      <header className="mb-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFB800] to-[#FF8A00] text-lg font-black text-zinc-950 shadow-lg shadow-amber-500/20">
            L
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight text-white">Locket Studio</h1>
            <p className="text-[11px] text-zinc-400">Upload ảnh & video phong cách locket.top</p>
          </div>
        </div>

        {user ? (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-2 pr-3 text-xs">
              {user.isDemo ? (
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
              )}
              <span className="max-w-[120px] truncate text-zinc-200">
                {user.isDemo ? "Demo Mode" : user.displayName || user.email}
              </span>
            </div>
            <button
              type="button"
              onClick={() => saveUser(null)}
              title="Đăng xuất"
              className="rounded-full border border-white/10 bg-white/5 p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLoginOpen(true)}
            className="flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
          >
            <LogIn className="h-3.5 w-3.5" />
            Đăng nhập
          </button>
        )}
      </header>

      {/* Main Studio Card */}
      <main className="space-y-5 rounded-[32px] border border-white/10 bg-[#121216]/85 p-5 shadow-2xl backdrop-blur-xl">
        <LocketPreview
          file={file}
          previewUrl={previewUrl}
          isVideo={isVideo}
          caption={caption}
          theme={activeTheme}
          customColors={customColors}
          zoom={zoom}
          offset={offset}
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
        />

        <button
          type="button"
          onClick={handleSend}
          disabled={sending || !file}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] py-3.5 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {!user ? "Đăng nhập để gửi" : sending ? "Đang xử lý & gửi..." : "Gửi lên Locket"}
        </button>
      </main>

      {/* Recent History */}
      {history.length > 0 && (
        <section className="mt-6 rounded-3xl border border-white/10 bg-[#121216]/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Clock className="h-3.5 w-3.5" />
              Lịch sử đăng gần đây
            </h2>
            <button
              type="button"
              onClick={() => {
                setHistory([]);
                localStorage.removeItem(HISTORY_STORAGE_KEY);
              }}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-500 transition hover:bg-white/5 hover:text-zinc-300"
            >
              <Trash2 className="h-3 w-3" />
              Xóa
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-2xl border border-white/5 bg-white/[0.03] p-2.5"
              >
                {item.thumb ? (
                  <img
                    src={item.thumb}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-zinc-300">
                    <Video className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-white">
                    {item.caption || "(Không có chú thích)"}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-[10px] text-zinc-400">
                    <span>{item.createdAt}</span>
                    <span>•</span>
                    <span>{item.themeLabel}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-medium ${
                        item.mode === "demo"
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-emerald-500/15 text-emerald-300"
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
        onSaveApiKey={(key) => {
          setSavedApiKey(key);
          try {
            localStorage.setItem(API_KEY_STORAGE_KEY, key);
          } catch {
            // Ignore storage errors
          }
        }}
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
    </div>
  );
}
