import { useState } from "react";
import { Palette, Plus, Users, X } from "lucide-react";
import { OVERLAY_THEMES } from "../constants/themes.js";

export default function OverlayPicker({
  caption,
  onCaptionChange,
  selectedThemeId,
  onSelectTheme,
  customColors,
  onCustomColorsChange,
  recipientMode,
  onRecipientModeChange,
  savedFriends,
  selectedFriendUids,
  onToggleFriend,
  onAddFriend,
  onRemoveFriend,
}) {
  const [friendName, setFriendName] = useState("");
  const [friendUid, setFriendUid] = useState("");

  const handleAddFriend = (e) => {
    e.preventDefault();
    const uid = friendUid.trim();
    if (!uid) return;
    onAddFriend({ uid, name: friendName.trim() || uid.slice(0, 8) });
    setFriendName("");
    setFriendUid("");
  };

  return (
    <div className="space-y-3">
      <div>
        <input
          type="text"
          maxLength={100}
          value={caption}
          onChange={(e) => onCaptionChange(e.target.value)}
          placeholder="Thêm chú thích (caption)..."
          className="theme-input w-full rounded-2xl px-4 py-3 text-sm outline-none transition focus:ring-2 focus:ring-amber-400/50"
        />
      </div>

      {/* Caption themes */}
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
                  ? "border-amber-400 bg-amber-400/15"
                  : "theme-elevated theme-muted hover:opacity-90"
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
              ? "border-amber-400 bg-amber-400/15"
              : "theme-elevated theme-muted hover:opacity-90"
          }`}
        >
          <Palette className="h-3.5 w-3.5 text-amber-400" />
          Tùy chỉnh
        </button>
      </div>

      {customColors.enabled && (
        <div className="theme-elevated theme-muted flex flex-wrap items-center gap-4 rounded-2xl px-4 py-2.5 text-xs">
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

      {/* Recipients selector */}
      <div className="theme-elevated space-y-2.5 rounded-2xl px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="theme-muted flex items-center gap-1.5 text-xs font-medium">
            <Users className="h-3.5 w-3.5 text-amber-400" />
            Người nhận
          </span>
          <div className="inline-flex rounded-full p-0.5 text-[11px] font-semibold" style={{ backgroundColor: "rgba(128,128,128,0.16)" }}>
            <button
              type="button"
              onClick={() => onRecipientModeChange("all")}
              className={`rounded-full px-3 py-1 transition ${
                recipientMode === "all" ? "theme-accent-btn" : "theme-muted"
              }`}
            >
              Tất cả bạn bè
            </button>
            <button
              type="button"
              onClick={() => onRecipientModeChange("selected")}
              className={`rounded-full px-3 py-1 transition ${
                recipientMode === "selected" ? "theme-accent-btn" : "theme-muted"
              }`}
            >
              Chọn riêng{selectedFriendUids.length > 0 ? ` (${selectedFriendUids.length})` : ""}
            </button>
          </div>
        </div>

        {recipientMode === "selected" && (
          <div className="space-y-2 border-t pt-2.5" style={{ borderColor: "var(--border-color)" }}>
            {savedFriends.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {savedFriends.map((f) => {
                  const selected = selectedFriendUids.includes(f.uid);
                  return (
                    <span
                      key={f.uid}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                        selected
                          ? "border-amber-400 bg-amber-400/20"
                          : "theme-muted border-white/15 bg-black/10"
                      }`}
                    >
                      <button type="button" onClick={() => onToggleFriend(f.uid)}>
                        {f.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFriend(f.uid)}
                        aria-label={`Xóa ${f.name}`}
                        className="opacity-65 hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleAddFriend} className="flex flex-wrap gap-1.5">
              <input
                type="text"
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                placeholder="Tên gợi nhớ"
                className="theme-input w-28 flex-1 rounded-xl px-2.5 py-1.5 text-[11px] outline-none"
              />
              <input
                type="text"
                value={friendUid}
                onChange={(e) => setFriendUid(e.target.value)}
                placeholder="UID bạn bè"
                className="theme-input w-36 flex-[1.4] rounded-xl px-2.5 py-1.5 text-[11px] outline-none"
              />
              <button
                type="submit"
                className="theme-accent-btn inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
