import { Palette } from "lucide-react";
import { OVERLAY_THEMES, QUICK_EMOJIS } from "../constants/themes.js";

export default function OverlayPicker({
  caption,
  onCaptionChange,
  selectedThemeId,
  onSelectTheme,
  customColors,
  onCustomColorsChange,
  showCaptionInput = true,
}) {
  const appendEmoji = (emoji) => {
    onCaptionChange(`${caption}${emoji}`.slice(0, 100));
  };

  return (
    <div className="mx-auto w-[min(92vw,390px)] space-y-2.5">
      {showCaptionInput && (
        <input
          type="text"
          maxLength={100}
          value={caption}
          onChange={(e) => onCaptionChange(e.target.value)}
          placeholder="Thêm tin nhắn..."
          className="theme-input w-full rounded-full px-4 py-2.5 text-center text-sm outline-none transition focus:ring-2 focus:ring-amber-400/50"
        />
      )}

      {/* Quick emojis */}
      <div className="no-scrollbar flex items-center justify-center gap-1.5 overflow-x-auto">
        {QUICK_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => appendEmoji(emoji)}
            className="theme-pill shrink-0 rounded-full px-2.5 py-1 text-sm transition hover:scale-105 active:scale-95"
          >
            {emoji}
          </button>
        ))}
      </div>

      {/* Streamlined Caption & Gradient Presets */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        {OVERLAY_THEMES.map((theme) => {
          const active = !customColors.enabled && selectedThemeId === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => {
                onCustomColorsChange({ ...customColors, enabled: false });
                onSelectTheme(theme);
              }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                active ? "ring-2 ring-amber-400 theme-pill" : "theme-pill theme-muted hover:opacity-85"
              }`}
            >
              <span
                className="h-3 w-3 rounded-full ring-1 ring-black/15"
                style={{ background: theme.previewBg }}
              />
              {theme.label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onCustomColorsChange({ ...customColors, enabled: !customColors.enabled })}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
            customColors.enabled
              ? "ring-2 ring-amber-400 theme-pill"
              : "theme-pill theme-muted hover:opacity-85"
          }`}
        >
          <Palette className="h-3.5 w-3.5 text-amber-500" />
          Tùy chỉnh
        </button>
      </div>

      {customColors.enabled && (
        <div className="theme-pill theme-muted flex flex-wrap items-center justify-center gap-4 rounded-2xl px-4 py-2 text-xs">
          <label className="flex items-center gap-1.5">
            <span>Nền 1</span>
            <input
              type="color"
              value={customColors.bgStart}
              onChange={(e) => onCustomColorsChange({ ...customColors, bgStart: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded bg-transparent"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>Nền 2</span>
            <input
              type="color"
              value={customColors.bgEnd}
              onChange={(e) => onCustomColorsChange({ ...customColors, bgEnd: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded bg-transparent"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span>Chữ</span>
            <input
              type="color"
              value={customColors.text}
              onChange={(e) => onCustomColorsChange({ ...customColors, text: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded bg-transparent"
            />
          </label>
        </div>
      )}
    </div>
  );
}
