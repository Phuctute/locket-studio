import { useEffect, useState } from "react";
import {
  CalendarRange,
  EyeOff,
  Frame,
  KeyRound,
  LogOut,
  Moon,
  Sun,
  Trash2,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { UI_THEMES } from "../constants/uiThemes.js";
import { CAMERA_FRAMES } from "../utils/smartOverlays.js";

export default function MenuDrawer({
  open,
  onClose,
  uiTheme,
  onSelectUiTheme,
  frameId = "none",
  onSelectFrame,
  anonymousView = false,
  onToggleAnonymousView,
  onOpenFriends,
  onOpenProfileEdit,
  onOpenRollcall,
  runtimeMode,
  user,
  onLogout,
  savedApiKey,
  onSaveApiKey,
  onClearCache,
}) {
  const [apiKeyDraft, setApiKeyDraft] = useState(savedApiKey || "");

  useEffect(() => {
    setApiKeyDraft(savedApiKey || "");
  }, [savedApiKey, open]);

  if (!open) return null;

  const isLight = (UI_THEMES.find((t) => t.id === uiTheme) || UI_THEMES[0]).isLight;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]">
      <div className="flex-1" onClick={onClose} />
      <aside className="theme-card flex h-full w-full max-w-[300px] flex-col overflow-y-auto border-y-0 border-r-0 p-5 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold tracking-wide text-amber-500">
            LOCKET TUCO
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectUiTheme(isLight ? "dark" : "light")}
              aria-label="Đổi sáng/tối"
              className="theme-elevated rounded-full p-2 transition hover:opacity-80"
            >
              {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-amber-400" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng menu"
              className="theme-elevated rounded-full p-2 transition hover:opacity-80"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {user && !user.isDemo && runtimeMode === "backend" && (
          <section className="mb-4 space-y-1.5">
            <h3 className="theme-muted mb-2 text-[11px] font-bold uppercase tracking-wider">
              Tài khoản & Tiện ích
            </h3>
            {onOpenProfileEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenProfileEdit();
                }}
                className="theme-elevated flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-semibold transition hover:opacity-85"
              >
                <UserCog className="h-4 w-4 text-amber-500" />
                Chỉnh sửa hồ sơ & Avatar
              </button>
            )}
            {onOpenFriends && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFriends();
                }}
                className="theme-elevated flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-semibold transition hover:opacity-85"
              >
                <Users className="h-4 w-4 text-sky-500" />
                Quản lý bạn bè & Lời mời
              </button>
            )}
            {onOpenRollcall && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRollcall();
                }}
                className="theme-elevated flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-xs font-semibold transition hover:opacity-85"
              >
                <CalendarRange className="h-4 w-4 text-emerald-500" />
                Rollcall tuần
              </button>
            )}
            {onToggleAnonymousView && (
              <button
                type="button"
                onClick={onToggleAnonymousView}
                className="theme-elevated flex w-full items-center justify-between rounded-2xl px-3 py-2 text-xs font-semibold transition hover:opacity-85"
              >
                <span className="inline-flex items-center gap-2.5">
                  <EyeOff className="h-4 w-4 text-violet-500" />
                  Xem ẩn danh
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    anonymousView ? "bg-[#FFD233] text-zinc-950" : "theme-pill theme-muted"
                  }`}
                >
                  {anonymousView ? "BẬT" : "TẮT"}
                </span>
              </button>
            )}
          </section>
        )}

        {onSelectFrame && (
          <section className="mb-4">
            <h3 className="theme-muted mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
              <Frame className="h-3.5 w-3.5" />
              Khung Camera
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {CAMERA_FRAMES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onSelectFrame(f.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    frameId === f.id ? "bg-[#FFD233] text-zinc-950" : "theme-pill theme-muted"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="mb-5">
          <h3 className="theme-muted mb-2 text-[11px] font-bold uppercase tracking-wider">
            Giao diện
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {UI_THEMES.map((theme) => {
              const active = uiTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onSelectUiTheme(theme.id)}
                  className="flex flex-col gap-1.5 rounded-2xl border p-2.5 text-left transition hover:opacity-90"
                  style={{
                    backgroundColor: theme.swatches[1],
                    color: theme.isLight ? "#18181b" : "#f4f4f5",
                    borderColor: active ? theme.swatches[2] : "rgba(128,128,128,0.24)",
                    boxShadow: active ? `0 0 0 1px ${theme.swatches[2]}` : "none",
                  }}
                >
                  <span className="text-xs font-semibold">{theme.label}</span>
                  <div className="flex items-center gap-1">
                    {theme.swatches.map((color, idx) => (
                      <span
                        key={idx}
                        className="h-3 w-3 rounded-full border border-black/15"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section
          className="mt-auto space-y-2.5 border-t pt-4"
          style={{ borderColor: "var(--border-color)" }}
        >
          {runtimeMode === "standalone" && (
            <div className="mb-2 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-medium">
                <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                Firebase API Key
              </label>
              <input
                type="password"
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="AIzaSy..."
                className="theme-input w-full rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-amber-400/50"
              />
              <button
                type="button"
                onClick={() => onSaveApiKey(apiKeyDraft.trim())}
                className="theme-accent-btn w-full rounded-xl py-2 text-xs font-bold transition hover:brightness-110"
              >
                Lưu Key
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClearCache}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 py-2.5 text-xs font-semibold text-amber-600 transition hover:bg-amber-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xoá Cache & Lịch sử
          </button>

          {user && (
            <button
              type="button"
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất
            </button>
          )}

          <p className="theme-muted pt-1 text-center text-[11px]">© Locket Tuco</p>
        </section>
      </aside>
    </div>
  );
}
