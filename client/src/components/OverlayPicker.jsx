import { Palette } from "lucide-react";
import { OVERLAY_THEMES } from "../constants/themes.js";

export default function OverlayPicker({
  caption,
  onCaptionChange,
  selectedThemeId,
  onSelectTheme,
  customColors,
  onCustomColorsChange,
}) {
  return (
    <div className="space-y-3">
      <div>
        <input
          type="text"
          maxLength={100}
          value={caption}
          onChange={(e) => onCaptionChange(e.target.value)}
          placeholder="Thêm chú thích (caption)..."
          className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-amber-400/60"
        />
      </div>

      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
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
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "border-amber-400 bg-amber-400/15 text-white"
                  : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              <span
                className="h-3.5 w-3.5 rounded-full ring-1 ring-white/25"
                style={{ background: theme.previewBg }}
              />
              {theme.label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onCustomColorsChange({ ...customColors, enabled: !customColors.enabled })}
          className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
            customColors.enabled
              ? "border-amber-400 bg-amber-400/15 text-white"
              : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
          }`}
        >
          <Palette className="h-3.5 w-3.5 text-amber-400" />
          Tùy chỉnh
        </button>
      </div>

      {customColors.enabled && (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs text-zinc-300">
          <label className="flex items-center gap-2">
            <span>Nền 1</span>
            <input
              type="color"
              value={customColors.bgStart}
              onChange={(e) => onCustomColorsChange({ ...customColors, bgStart: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded bg-transparent"
            />
          </label>
          <label className="flex items-center gap-2">
            <span>Nền 2</span>
            <input
              type="color"
              value={customColors.bgEnd}
              onChange={(e) => onCustomColorsChange({ ...customColors, bgEnd: e.target.value })}
              className="h-6 w-8 cursor-pointer rounded bg-transparent"
            />
          </label>
          <label className="flex items-center gap-2">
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
