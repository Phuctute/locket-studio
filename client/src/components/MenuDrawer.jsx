import { useEffect, useState } from "react";
import { KeyRound, Moon, Sun, Trash2, X } from "lucide-react";
import { UI_THEMES } from "../constants/uiThemes.js";

export default function MenuDrawer({
  open,
  onClose,
  uiTheme,
  onSelectUiTheme,
  runtimeMode,
  savedApiKey,
  onSaveApiKey,
  onClearCache,
}) {
  const [apiKeyDraft, setApiKeyDraft] = useState(savedApiKey || "");

  useEffect(() => {
    setApiKeyDraft(savedApiKey || "");
  }, [savedApiKey, open]);

  if (!open) return null;

  const currentThemeObj = UI_THEMES.find((t) => t.id === uiTheme) || UI_THEMES[0];
  const isLight = currentThemeObj.isLight;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm">
      <div className="flex-1" onClick={onClose} />
      <aside className="theme-card flex h-full w-full max-w-[330px] flex-col overflow-y-auto border-y-0 border-r-0 p-5 shadow-2xl">
        {/* Top Row */}
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-black tracking-wide">MENU</h2>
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

        {/* Status badge */}
        <div className="theme-elevated mb-5 flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-medium">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
            Sẵn sàng hoạt động
          </div>
          <span className="theme-muted text-[11px]">
            {runtimeMode === "backend" ? "Local Server" : "Web Độc Lập"}
          </span>
        </div>

        {/* Theme Grid (inspired by locket.top/settings) */}
        <section className="mb-5">
          <h3 className="theme-muted mb-2.5 text-[11px] font-bold uppercase tracking-wider">
            Chọn Giao Diện ({UI_THEMES.length})
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {UI_THEMES.map((theme) => {
              const active = uiTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onSelectUiTheme(theme.id)}
                  className={`flex flex-col gap-1.5 rounded-2xl border p-2.5 text-left transition ${
                    active ? "ring-2" : "hover:opacity-90"
                  }`}
                  style={{
                    backgroundColor: theme.swatches[1],
                    color: theme.isLight ? "#18181b" : "#f4f4f5",
                    borderColor: active ? theme.swatches[2] : "rgba(128,128,128,0.22)",
                    boxShadow: active ? `0 0 0 1px ${theme.swatches[2]}` : "none",
                  }}
                >
                  <span className="text-xs font-semibold">{theme.label}</span>
                  <div className="flex items-center gap-1">
                    {theme.swatches.map((color, idx) => (
                      <span
                        key={idx}
                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* API Key & Cache settings */}
        <section className="space-y-3 border-t pt-4" style={{ borderColor: "var(--border-color)" }}>
          <h3 className="theme-muted text-[11px] font-bold uppercase tracking-wider">
            Cấu hình API & Cache
          </h3>

          {runtimeMode === "standalone" && (
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-medium">
                <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                Locket Firebase API Key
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
                Lưu API Key
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClearCache}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/15 py-2.5 text-xs font-semibold text-amber-400 transition hover:bg-amber-500/25"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xoá Cache & Lịch sử
          </button>
        </section>

        <p className="theme-muted mt-auto pt-5 text-center text-[11px]">
          Locket Studio v1.1 • Tham khảo UX locket.top
        </p>
      </aside>
    </div>
  );
}
