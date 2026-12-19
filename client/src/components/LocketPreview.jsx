import { useRef, useState } from "react";
import { ImagePlus, Move, RotateCcw, X, ZoomIn } from "lucide-react";
import { buildOverlayStyle } from "../constants/themes.js";

export default function LocketPreview({
  file,
  previewUrl,
  isVideo,
  caption,
  theme,
  customColors,
  zoom,
  offset,
  onZoomChange,
  onOffsetChange,
  onSelectFile,
  onClear,
}) {
  const inputRef = useRef(null);
  const dragRef = useRef(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const displayText = caption.trim()
    ? theme.prefix && !caption.trim().startsWith(theme.prefix.trim())
      ? `${theme.prefix}${caption.trim()}`
      : caption.trim()
    : "";

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) onSelectFile(dropped);
  };

  const handlePointerDown = (e) => {
    if (!previewUrl || isVideo) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
      size: e.currentTarget.getBoundingClientRect().width || 360,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const { startX, startY, originX, originY, size } = dragRef.current;
    const dx = ((e.clientX - startX) / size) * 100;
    const dy = ((e.clientY - startY) / size) * 100;
    const limit = Math.max(0, ((zoom - 1) / zoom) * 50 + 20);
    onOffsetChange({
      x: Math.max(-limit, Math.min(limit, originX + dx)),
      y: Math.max(-limit, Math.min(limit, originY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDrop}
        className={`relative aspect-square w-full max-w-[360px] overflow-hidden rounded-[42px] border transition ${
          isDraggingOver
            ? "border-amber-400 bg-amber-500/10 ring-4 ring-amber-400/20"
            : "border-white/10 bg-[#121216]"
        } shadow-[0_24px_80px_rgba(0,0,0,0.65)]`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            if (chosen) onSelectFile(chosen);
            e.target.value = "";
          }}
        />

        {previewUrl ? (
          <>
            {isVideo ? (
              <video
                src={previewUrl}
                controls
                playsInline
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
              >
                <img
                  src={previewUrl}
                  alt="Preview"
                  draggable={false}
                  className="h-full w-full select-none object-cover"
                  style={{
                    transform: `translate(${offset.x}%, ${offset.y}%) scale(${zoom})`,
                    transformOrigin: "center",
                  }}
                />
              </div>
            )}

            <button
              type="button"
              onClick={onClear}
              aria-label="Xóa file"
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition hover:bg-black/80"
            >
              <X className="h-4 w-4" />
            </button>

            {displayText && (
              <div className="pointer-events-none absolute inset-x-4 bottom-5 z-10 flex justify-center">
                <div
                  className="max-w-[92%] break-words rounded-full px-4 py-2 text-center text-sm font-semibold shadow-xl"
                  style={buildOverlayStyle(theme, customColors)}
                >
                  {displayText}
                </div>
              </div>
            )}

            {!isVideo && (
              <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-medium text-zinc-200 backdrop-blur-md">
                <Move className="h-3 w-3" />
                Kéo để căn
              </div>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center transition hover:bg-white/[0.03]"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#FFB800]/20 to-[#FF8A00]/20 ring-1 ring-amber-400/30">
              <ImagePlus className="h-8 w-8 text-amber-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Chọn hoặc kéo thả ảnh / video</p>
              <p className="mt-1 text-xs text-zinc-400">Hỗ trợ ảnh vuông tự động & video tối đa 10MB</p>
            </div>
          </button>
        )}
      </div>

      {file && !isVideo && (
        <div className="flex w-full max-w-[360px] items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2">
          <ZoomIn className="h-4 w-4 shrink-0 text-amber-400" />
          <input
            type="range"
            min="1"
            max="2.5"
            step="0.02"
            value={zoom}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-amber-400"
          />
          <span className="w-9 text-right text-[11px] font-medium text-zinc-300">
            {zoom.toFixed(1)}x
          </span>
          <button
            type="button"
            onClick={() => {
              onZoomChange(1);
              onOffsetChange({ x: 0, y: 0 });
            }}
            title="Đặt lại khung"
            className="rounded-lg p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
