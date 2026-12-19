import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Image as ImageIcon,
  ImagePlus,
  Move,
  RefreshCw,
  RotateCcw,
  X,
  ZoomIn,
} from "lucide-react";
import { buildOverlayStyle } from "../constants/themes.js";
import { PHOTO_FILTERS, getFilterCss } from "../utils/imageCrop.js";

export default function LocketPreview({
  file,
  previewUrl,
  isVideo,
  caption,
  theme,
  customColors,
  zoom,
  offset,
  filterId,
  onFilterChange,
  onZoomChange,
  onOffsetChange,
  onSelectFile,
  onClear,
}) {
  const inputRef = useRef(null);
  const dragRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [sourceMode, setSourceMode] = useState("gallery"); // "gallery" | "camera"
  const [facingMode, setFacingMode] = useState("user"); // "user" | "environment"
  const [cameraError, setCameraError] = useState("");
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (sourceMode !== "camera") {
      stopCamera();
      return undefined;
    }

    let cancelled = false;
    setCameraError("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Trình duyệt này không hỗ trợ mở camera trực tiếp.");
      return undefined;
    }

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode, width: { ideal: 1080 }, height: { ideal: 1080 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError("Không thể mở camera. Vui lòng cấp quyền truy cập camera.");
        }
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [sourceMode, facingMode, stopCamera]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const displayText = caption.trim()
    ? theme.prefix && !caption.trim().startsWith(theme.prefix.trim())
      ? `${theme.prefix}${caption.trim()}`
      : caption.trim()
    : "";

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setSourceMode("gallery");
      onSelectFile(dropped);
    }
  };

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const side = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - side) / 2;
    const sy = (video.videoHeight - side) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext("2d");

    if (facingMode === "user") {
      ctx.translate(side, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, side, side, 0, 0, side, side);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const captured = new File([blob], `camera_${Date.now()}.jpg`, { type: "image/jpeg" });
        stopCamera();
        setSourceMode("gallery");
        onSelectFile(captured);
      },
      "image/jpeg",
      0.92
    );
  };

  const handlePointerDown = (e) => {
    if (!previewUrl || isVideo || sourceMode === "camera") return;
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

  const filterCss = getFilterCss(filterId);

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Gallery vs Camera Toggle */}
      <div className="theme-elevated inline-flex items-center rounded-full p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setSourceMode("gallery")}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
            sourceMode === "gallery" ? "theme-accent-btn shadow-sm" : "theme-muted"
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5" />
          Thư viện
        </button>
        <button
          type="button"
          onClick={() => setSourceMode("camera")}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
            sourceMode === "camera" ? "theme-accent-btn shadow-sm" : "theme-muted"
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          Camera
        </button>
      </div>

      {/* 1:1 Locket Frame */}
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
        } shadow-[0_24px_80px_rgba(0,0,0,0.45)]`}
        style={{ borderColor: isDraggingOver ? undefined : "var(--border-color)" }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            if (chosen) {
              setSourceMode("gallery");
              onSelectFile(chosen);
            }
            e.target.value = "";
          }}
        />

        {sourceMode === "camera" ? (
          <div className="relative h-full w-full bg-black">
            {cameraError ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-zinc-300">
                <Camera className="h-8 w-8 text-amber-400" />
                <p>{cameraError}</p>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                  style={{ transform: facingMode === "user" ? "scaleX(-1)" : "none" }}
                />

                <div className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-5">
                  <button
                    type="button"
                    onClick={() => setFacingMode((m) => (m === "user" ? "environment" : "user"))}
                    aria-label="Đổi camera"
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition hover:bg-black/75"
                  >
                    <RefreshCw className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCapture}
                    aria-label="Chụp ảnh"
                    className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-white/20 backdrop-blur-sm transition active:scale-95"
                  >
                    <span className="h-12 w-12 rounded-full bg-white" />
                  </button>
                </div>
              </>
            )}
          </div>
        ) : previewUrl ? (
          <>
            {isVideo ? (
              <video src={previewUrl} controls playsInline className="h-full w-full object-cover" />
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
                    filter: filterCss,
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

      {/* Zoom & Filter controls for images */}
      {sourceMode === "gallery" && file && !isVideo && (
        <div className="w-full max-w-[360px] space-y-2">
          <div className="theme-elevated flex items-center gap-3 rounded-2xl px-3.5 py-2">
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
            <span className="theme-muted w-9 text-right text-[11px] font-medium">
              {zoom.toFixed(1)}x
            </span>
            <button
              type="button"
              onClick={() => {
                onZoomChange(1);
                onOffsetChange({ x: 0, y: 0 });
                onFilterChange("none");
              }}
              title="Đặt lại khung & bộ lọc"
              className="theme-muted rounded-lg p-1 transition hover:opacity-80"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {PHOTO_FILTERS.map((f) => {
              const active = filterId === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onFilterChange(f.id)}
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    active ? "theme-accent-btn shadow-sm" : "theme-elevated theme-muted hover:opacity-85"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
