import { useMemo, useState } from "react";
import {
  BatteryCharging,
  Bookmark,
  Clock,
  CloudSun,
  MapPin,
  Palette,
  Quote,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { OVERLAY_THEMES, QUICK_EMOJIS, getCurrentTimeLabel } from "../constants/themes.js";
import {
  fetchLiveLocationLabel,
  fetchLiveWeatherLabel,
  getBatteryLabel,
  getRandomQuote,
} from "../utils/smartOverlays.js";

export default function OverlayPicker({
  caption,
  onCaptionChange,
  selectedThemeId,
  onSelectTheme,
  customColors,
  onCustomColorsChange,
  presets = [],
  selectedPresetKey = null,
  onSelectPreset,
  savedCaptions = [],
  onSaveCaption,
  onRemoveSavedCaption,
  onNotify,
  showCaptionInput = true,
}) {
  const [showPresets, setShowPresets] = useState(false);
  const [presetQuery, setPresetQuery] = useState("");
  const [presetSection, setPresetSection] = useState("ALL");
  const [busySmart, setBusySmart] = useState("");

  const appendEmoji = (emoji) => {
    onCaptionChange(`${caption}${emoji}`.slice(0, 100));
  };

  const sections = useMemo(() => {
    const list = new Set(["ALL"]);
    presets.forEach((p) => {
      if (p.section) list.add(p.section);
    });
    return Array.from(list);
  }, [presets]);

  const filteredPresets = useMemo(() => {
    const q = presetQuery.trim().toLowerCase();
    return presets.filter((p) => {
      if (presetSection !== "ALL" && p.section !== presetSection) return false;
      if (!q) return true;
      return (
        String(p.text || "").toLowerCase().includes(q) ||
        String(p.key || "").toLowerCase().includes(q) ||
        String(p.section || "").toLowerCase().includes(q)
      );
    });
  }, [presets, presetQuery, presetSection]);

  const runSmart = async (id, fn, themeFallback) => {
    if (busySmart) return;
    setBusySmart(id);
    try {
      const value = await fn();
      onCaptionChange(value);
      if (themeFallback) {
        const found = OVERLAY_THEMES.find((t) => t.id === themeFallback);
        if (found) onSelectTheme(found);
      }
      if (onSelectPreset) onSelectPreset(null);
    } catch (err) {
      if (onNotify) onNotify("error", err.message || "Không lấy được dữ liệu trực tiếp.");
    } finally {
      setBusySmart("");
    }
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

      {/* Smart live overlay pills (free open APIs + device APIs) */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => runSmart("weather", fetchLiveWeatherLabel, "weather")}
          className="theme-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-80"
        >
          <CloudSun className="h-3.5 w-3.5 text-amber-500" />
          {busySmart === "weather" ? "..." : "Thời tiết"}
        </button>
        <button
          type="button"
          onClick={() => runSmart("location", fetchLiveLocationLabel, "location")}
          className="theme-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-80"
        >
          <MapPin className="h-3.5 w-3.5 text-rose-500" />
          {busySmart === "location" ? "..." : "Vị trí"}
        </button>
        <button
          type="button"
          onClick={() => runSmart("battery", getBatteryLabel, "standard")}
          className="theme-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-80"
        >
          <BatteryCharging className="h-3.5 w-3.5 text-emerald-500" />
          Pin
        </button>
        <button
          type="button"
          onClick={() => runSmart("time", async () => getCurrentTimeLabel(), "time")}
          className="theme-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-80"
        >
          <Clock className="h-3.5 w-3.5 text-sky-500" />
          Giờ
        </button>
        <button
          type="button"
          onClick={() => runSmart("quote", async () => getRandomQuote(), "standard")}
          className="theme-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-80"
        >
          <Quote className="h-3.5 w-3.5 text-violet-500" />
          Trích dẫn
        </button>
        {onSaveCaption && caption.trim() && (
          <button
            type="button"
            onClick={() => onSaveCaption(caption.trim())}
            className="theme-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-80"
          >
            <Bookmark className="h-3.5 w-3.5 text-amber-500" />
            Lưu
          </button>
        )}
      </div>

      {/* Saved favorite captions */}
      {savedCaptions.length > 0 && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {savedCaptions.map((text) => (
            <span
              key={text}
              className="theme-pill inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px]"
            >
              <button
                type="button"
                onClick={() => onCaptionChange(text)}
                className="max-w-[120px] truncate font-medium"
              >
                {text}
              </button>
              {onRemoveSavedCaption && (
                <button
                  type="button"
                  onClick={() => onRemoveSavedCaption(text)}
                  className="opacity-60 hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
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

      {/* Base Themes & Custom Gradient */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        {OVERLAY_THEMES.map((theme) => {
          const active = !customColors.enabled && !selectedPresetKey && selectedThemeId === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => {
                if (onSelectPreset) onSelectPreset(null);
                onCustomColorsChange({ ...customColors, enabled: false });
                onSelectTheme(theme);
              }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                active ? "theme-pill ring-2 ring-amber-400" : "theme-pill theme-muted hover:opacity-85"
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
          onClick={() => {
            if (onSelectPreset) onSelectPreset(null);
            onCustomColorsChange({ ...customColors, enabled: !customColors.enabled });
          }}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
            customColors.enabled
              ? "theme-pill ring-2 ring-amber-400"
              : "theme-pill theme-muted hover:opacity-85"
          }`}
        >
          <Palette className="h-3.5 w-3.5 text-amber-500" />
          Tùy chỉnh
        </button>

        {presets.length > 0 && (
          <button
            type="button"
            onClick={() => setShowPresets((v) => !v)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              showPresets || selectedPresetKey
                ? "theme-accent-btn"
                : "theme-pill hover:opacity-85"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Kho {presets.length} mẫu
          </button>
        )}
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

      {/* Full 158 Locket Caption Presets Drawer */}
      {showPresets && presets.length > 0 && (
        <div className="theme-elevated space-y-2 rounded-2xl p-3">
          <div className="relative">
            <Search className="theme-muted pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
            <input
              type="text"
              value={presetQuery}
              onChange={(e) => setPresetQuery(e.target.value)}
              placeholder="Tìm mẫu meme, trend, lễ hội..."
              className="theme-input w-full rounded-full py-1.5 pl-8 pr-3 text-xs outline-none"
            />
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {sections.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setPresetSection(sec)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                  presetSection === sec ? "bg-[#FFD233] text-zinc-950" : "theme-pill theme-muted"
                }`}
              >
                {sec === "ALL" ? "Tất cả" : sec}
              </button>
            ))}
          </div>
          <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-1">
            {filteredPresets.slice(0, 160).map((p) => {
              const active = selectedPresetKey === p.key;
              const bg =
                p.colors?.length >= 2
                  ? `linear-gradient(135deg, ${p.colors[0]}, ${p.colors[1]})`
                  : p.colors?.[0] || "rgba(39,39,42,0.85)";
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    onCustomColorsChange({ ...customColors, enabled: false });
                    if (onSelectPreset) onSelectPreset(p);
                    if (p.text) onCaptionChange(p.text);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:brightness-110 ${
                    active ? "ring-2 ring-amber-400" : ""
                  }`}
                  style={{ background: bg, color: p.textColor || "#FFFFFF" }}
                >
                  {p.icon && <span>{p.icon}</span>}
                  <span>{p.text || p.key.replace(/_/g, " ")}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
