import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  Loader2,
  Move,
  RefreshCw,
  Send,
  Sparkles,
  Timer,
  X,
  Zap,
} from "lucide-react";
import { buildOverlayStyle } from "../constants/themes.js";
import { PHOTO_FILTERS, getFilterCss } from "../utils/imageCrop.js";

const ZOOM_STEPS = [1, 1.5, 2];
const TIMER_STEPS = [0, 3, 5];

const formatMb = (bytes) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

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
  sending,
  onFilterChange,
  onZoomChange,
  onOffsetChange,
  onSelectFile,
  onClear,
  onSend,
}) {
  const inputRef = useRef(null);
  const dragRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState("user");
  const [flashOn, setFlashOn] = useState(false);
  const [timerSec, setTimerSec] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const timerRef = useRef(null);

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
    if (!cameraActive || previewUrl) {
      stopCamera();
      return undefined;
    }

    let cancelled = false;
    setCameraError("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Trình duyệt không hỗ trợ mở camera trực tiếp.");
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
          setCameraError("Không thể mở camera. Vui lòng cấp quyền truy cập.");
        }
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [cameraActive, facingMode, previewUrl, stopCamera]);

  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
      stopCamera();
    },
    [stopCamera]
  );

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
      setCameraActive(false);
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
        setCameraActive(false);
        onSelectFile(captured);
      },
      "image/jpeg",
      0.92
    );
  };

  const handleShutterClick = () => {
    if (!cameraActive) {
      setCameraActive(true);
      return;
    }
    if (countdown > 0) return;
    if (timerSec === 0) {
      handleCapture();
      return;
    }
    setCountdown(timerSec);
    let left = timerSec;
    timerRef.current = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        setCountdown(0);
        handleCapture();
      } else {
        setCountdown(left);
      }
    }, 1000);
  };

  const handleCycleTimer = () => {
    const nextIdx = (TIMER_STEPS.indexOf(timerSec) + 1) % TIMER_STEPS.length;
    setTimerSec(TIMER_STEPS[nextIdx]);
  };

  const handleCycleFilter = () => {
    if (previewUrl && !isVideo) {
      const idx = PHOTO_FILTERS.findIndex((f) => f.id === filterId);
      onFilterChange(PHOTO_FILTERS[(idx + 1) % PHOTO_FILTERS.length].id);
      setShowFilters(true);
      return;
    }
    setShowFilters((v) => !v);
  };

  const handleFlipOrOpenCamera = () => {
    if (!cameraActive) {
      setCameraActive(true);
      return;
    }
    setFacingMode((m) => (m === "user" ? "environment" : "user"));
  };

  const handleCycleZoom = () => {
    const nextIdx = (ZOOM_STEPS.findIndex((s) => Math.abs(s - zoom) < 0.1) + 1) % ZOOM_STEPS.length;
    onZoomChange(ZOOM_STEPS[nextIdx]);
    if (ZOOM_STEPS[nextIdx] === 1) onOffsetChange({ x: 0, y: 0 });
  };

  const handlePointerDown = (e) => {
    if (!previewUrl || isVideo) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
      size: e.currentTarget.getBoundingClientRect().width || 380,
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
    <div className="flex flex-col items-center gap-6">
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          if (chosen) {
            setCameraActive(false);
            onSelectFile(chosen);
          }
          e.target.value = "";
        }}
      />

      {/* 1:1 Squircle Viewfinder — Locket Tuco minimalist style */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDrop}
        className={`relative aspect-square w-[min(90vw,390px)] overflow-hidden rounded-[56px] bg-[#1f2937] shadow-lg shadow-black/10 transition ${
          isDraggingOver ? "ring-4 ring-[#FFD233]" : ""
        }`}
      >
        {/* Top-left: Flash */}
        {!isVideo && (
          <button
            type="button"
            onClick={() => setFlashOn((v) => !v)}
            aria-label="Đèn flash"
            title={flashOn ? "Đang bật flash" : "Bật flash"}
            className={`absolute left-5 top-5 z-20 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md transition ${
              flashOn ? "bg-[#FFD233] text-zinc-950" : "bg-black/30 text-white hover:bg-black/45"
            }`}
          >
            <Zap className={`h-4 w-4 ${flashOn ? "fill-zinc-950" : "fill-white"}`} />
          </button>
        )}

        {/* Top-right: Timer */}
        {!isVideo && !previewUrl && (
          <button
            type="button"
            onClick={handleCycleTimer}
            aria-label="Hẹn giờ chụp"
            title="Hẹn giờ chụp (0s / 3s / 5s)"
            className={`absolute right-5 top-5 z-20 flex h-9 min-w-[36px] items-center justify-center gap-0.5 rounded-full px-2 text-xs font-bold backdrop-blur-md transition ${
              timerSec > 0 ? "bg-[#FFD233] text-zinc-950" : "bg-black/30 text-white hover:bg-black/45"
            }`}
          >
            <Timer className="h-4 w-4" />
            {timerSec > 0 && <span>{timerSec}s</span>}
          </button>
        )}

        {/* Bottom-center: Zoom */}
        {!isVideo && (
          <button
            type="button"
            onClick={handleCycleZoom}
            aria-label="Mức zoom"
            title="Đổi mức zoom (1x / 1.5x / 2x)"
            className="absolute bottom-5 left-1/2 z-20 flex h-9 -translate-x-1/2 items-center justify-center rounded-full bg-black/30 px-3 text-xs font-bold text-white backdrop-blur-md transition hover:bg-black/45"
          >
            {zoom.toFixed(zoom % 1 === 0 ? 0 : 1)}x
          </button>
        )}

        {/* Bottom-right: Filter toggle */}
        {!isVideo && (
          <button
            type="button"
            onClick={handleCycleFilter}
            aria-label="Chọn filter"
            title="Chọn bộ lọc màu"
            className={`absolute bottom-5 right-5 z-20 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md transition ${
              filterId !== "none" || showFilters
                ? "bg-[#FFD233] text-zinc-950"
                : "bg-black/30 text-white hover:bg-black/45"
            }`}
          >
            <Sparkles className="h-4 w-4" />
          </button>
        )}

        {/* Timer countdown overlay */}
        {countdown > 0 && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/25">
            <span className="font-display text-7xl font-bold text-white drop-shadow-lg">
              {countdown}
            </span>
          </div>
        )}

        {previewUrl ? (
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

            {!isVideo && (
              <div className="pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2 flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-1 text-[10px] font-medium text-white/90 backdrop-blur-md">
                <Move className="h-3 w-3" />
                Kéo để căn
              </div>
            )}

            {displayText && (
              <div className="pointer-events-none absolute inset-x-4 bottom-16 z-10 flex justify-center">
                <div
                  className="max-w-[92%] break-words rounded-full px-4 py-2 text-center text-sm font-semibold shadow-xl"
                  style={buildOverlayStyle(theme, customColors)}
                >
                  {displayText}
                </div>
              </div>
            )}
          </>
        ) : cameraActive ? (
          <div className="relative h-full w-full bg-black">
            {cameraError ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-zinc-300">
                <Camera className="h-8 w-8 text-white/70" />
                <p>{cameraError}</p>
              </div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
                style={{
                  transform: `${facingMode === "user" ? "scaleX(-1) " : ""}scale(${zoom})`,
                  filter: filterCss,
                }}
              />
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setCameraActive(true)}
            className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-white/75 transition hover:text-white"
          >
            <Camera className="h-12 w-12 opacity-65" />
            <span className="text-xs font-medium opacity-80">Nhấn để mở Camera</span>
          </button>
        )}
      </div>

      {/* File size & filters — only in Post-Edit */}
      {previewUrl && file && (
        <div className="-mt-3 flex w-[min(88vw,380px)] flex-col items-center gap-2">
          <p className="theme-muted text-[11px] font-medium">
            Dung lượng {isVideo ? "video" : "ảnh"}: <span className="font-semibold">{formatMb(file.size)}</span>
          </p>
          {!isVideo && (
            <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto pb-0.5">
              {PHOTO_FILTERS.map((f) => {
                const active = filterId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onFilterChange(f.id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      active ? "theme-accent-btn" : "theme-pill theme-muted hover:opacity-85"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Minimalist 3-Button Bar — exact locket.top/locket style */}
      <div className="flex w-full max-w-[260px] items-center justify-between">
        {previewUrl ? (
          <>
            <button
              type="button"
              onClick={onClear}
              disabled={sending}
              aria-label="Huỷ"
              title="Huỷ / Chọn lại"
              className="flex h-12 w-12 items-center justify-center rounded-full transition hover:opacity-70 disabled:opacity-40"
            >
              <X className="h-7 w-7 stroke-[2]" />
            </button>

            <button
              type="button"
              onClick={onSend}
              disabled={sending}
              aria-label="Gửi lên Locket"
              title="Gửi lên Locket"
              className="flex h-[80px] w-[80px] items-center justify-center rounded-full border-[4.5px] p-1.5 shadow-sm transition active:scale-95 disabled:opacity-60"
              style={{ borderColor: "var(--shutter-ring)" }}
            >
              <span className="flex h-full w-full items-center justify-center rounded-full bg-[#FFD233] text-zinc-950">
                {sending ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <Send className="h-6 w-6" />
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={sending}
              aria-label="Đổi ảnh"
              title="Đổi ảnh / video"
              className="flex h-12 w-12 items-center justify-center rounded-full transition hover:opacity-70 disabled:opacity-40"
            >
              <ImagePlus className="h-7 w-7 stroke-[1.9]" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              aria-label="Thư viện"
              title="Chọn ảnh / video từ thư viện"
              className="flex h-12 w-12 items-center justify-center rounded-full transition hover:opacity-70"
            >
              <ImagePlus className="h-7 w-7 stroke-[1.9]" />
            </button>

            <button
              type="button"
              onClick={handleShutterClick}
              aria-label={cameraActive ? "Chụp ảnh" : "Mở camera"}
              title={cameraActive ? "Chụp ảnh" : "Mở camera"}
              className="flex h-[80px] w-[80px] items-center justify-center rounded-full border-[4.5px] p-1.5 shadow-sm transition active:scale-95"
              style={{ borderColor: "var(--shutter-ring)" }}
            >
              <span
                className="h-full w-full rounded-full border border-black/10"
                style={{ backgroundColor: "var(--shutter-inner)" }}
              />
            </button>

            <button
              type="button"
              onClick={handleFlipOrOpenCamera}
              aria-label="Lật camera"
              title="Lật camera trước / sau"
              className="flex h-12 w-12 items-center justify-center rounded-full transition hover:opacity-70"
            >
              <RefreshCw className="h-7 w-7 stroke-[1.9]" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
