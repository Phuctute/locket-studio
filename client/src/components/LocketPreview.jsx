import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Timer,
  X,
  Zap,
} from "lucide-react";
import { buildOverlayStyle } from "../constants/themes.js";
import { PHOTO_FILTERS, getFilterCss } from "../utils/imageCrop.js";
import { CAMERA_FRAMES } from "../utils/smartOverlays.js";

const ZOOM_STEPS = [1, 1.5, 2];
const TIMER_STEPS = [0, 3, 5];

export default function LocketPreview({
  previewUrl,
  isVideo,
  caption,
  theme,
  customColors,
  zoom,
  offset,
  rotate = 0,
  flipH = false,
  flipV = false,
  skipCrop = false,
  frameId = "none",
  filterId,
  sending,
  showTools,
  onToggleTools,
  onCaptionChange,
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
  const [captureMode, setCaptureMode] = useState("photo"); // "photo" | "video"
  const [facingMode, setFacingMode] = useState("user");
  const [flashOn, setFlashOn] = useState(false);
  const [screenFlash, setScreenFlash] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [timerSec, setTimerSec] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const timerRef = useRef(null);
  const recorderRef = useRef(null);
  const recordChunksRef = useRef([]);
  const recordTickRef = useRef(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setCountdown(0);
  }, []);

  const stopRecordingTimer = useCallback(() => {
    if (recordTickRef.current) {
      clearInterval(recordTickRef.current);
      recordTickRef.current = null;
    }
  }, []);

  const applyTorch = useCallback(async (stream, enabled) => {
    const track = stream?.getVideoTracks?.()[0];
    if (!track || typeof track.getCapabilities !== "function") return false;
    try {
      const caps = track.getCapabilities();
      if (!caps?.torch) return false;
      await track.applyConstraints({ advanced: [{ torch: Boolean(enabled) }] });
      return true;
    } catch {
      return false;
    }
  }, []);

  const stopCamera = useCallback(() => {
    clearTimer();
    stopRecordingTimer();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      } catch {
        // Ignore stop error
      }
    }
    recorderRef.current = null;
    setRecording(false);
    setRecordSec(0);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [clearTimer, stopRecordingTimer]);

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

    const wantAudio = captureMode === "video";
    const openStream = async () => {
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1080 }, height: { ideal: 1080 } },
          audio: wantAudio,
        });
      } catch {
        if (!wantAudio) throw new Error("camera_denied");
        return navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1080 }, height: { ideal: 1080 } },
          audio: false,
        });
      }
    };

    openStream()
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        if (flashOn && facingMode === "environment") {
          applyTorch(stream, true);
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
  }, [cameraActive, captureMode, facingMode, previewUrl, stopCamera, applyTorch]);

  useEffect(() => {
    if (streamRef.current && facingMode === "environment") {
      applyTorch(streamRef.current, flashOn);
    }
  }, [flashOn, facingMode, applyTorch]);

  useEffect(
    () => () => {
      stopCamera();
    },
    [stopCamera]
  );

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setCameraActive(false);
      onSelectFile(dropped);
    }
  };

  const handleCapture = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    // Front camera screen-flash fallback (rear camera uses real torch when supported)
    const needsScreenFlash = flashOn && facingMode === "user";
    if (needsScreenFlash) {
      setScreenFlash(true);
      await new Promise((r) => setTimeout(r, 140));
    }

    const baseSide = Math.min(video.videoWidth, video.videoHeight);
    const zoomedSide = baseSide / Math.max(1, zoom);
    const sx = (video.videoWidth - zoomedSide) / 2;
    const sy = (video.videoHeight - zoomedSide) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = baseSide;
    canvas.height = baseSide;
    const ctx = canvas.getContext("2d");

    if (facingMode === "user") {
      ctx.translate(baseSide, 0);
      ctx.scale(-1, 1);
    }
    const activeCssFilter = getFilterCss(filterId);
    if (activeCssFilter && activeCssFilter !== "none") {
      ctx.filter = activeCssFilter;
    }
    ctx.drawImage(video, sx, sy, zoomedSide, zoomedSide, 0, 0, baseSide, baseSide);
    ctx.filter = "none";

    if (needsScreenFlash) {
      setScreenFlash(false);
    }

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const captured = new File([blob], `camera_${Date.now()}.jpg`, { type: "image/jpeg" });
        stopCamera();
        setCameraActive(false);
        onSelectFile(captured, { preserveFilter: true });
      },
      "image/jpeg",
      0.92
    );
  };

  const stopRecording = () => {
    stopRecordingTimer();
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") {
      setCameraError("Trình duyệt không hỗ trợ quay video trực tiếp.");
      return;
    }
    const candidates = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
    const mimeType = candidates.find((t) => MediaRecorder.isTypeSupported?.(t)) || "";
    try {
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recordChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stopRecordingTimer();
        setRecording(false);
        setRecordSec(0);
        const type = recorder.mimeType || mimeType || "video/webm";
        const ext = type.includes("mp4") ? "mp4" : "webm";
        const blob = new Blob(recordChunksRef.current, { type });
        if (blob.size > 0) {
          const recorded = new File([blob], `video_${Date.now()}.${ext}`, { type });
          stopCamera();
          setCameraActive(false);
          onSelectFile(recorded);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSec(0);
      let secs = 0;
      recordTickRef.current = setInterval(() => {
        secs += 1;
        setRecordSec(secs);
        if (secs >= 15) {
          stopRecording();
        }
      }, 1000);
    } catch {
      setCameraError("Không thể bắt đầu quay video trên thiết bị này.");
    }
  };

  const handleShutterClick = () => {
    if (!cameraActive) {
      setCameraActive(true);
      return;
    }
    if (captureMode === "video") {
      if (recording) stopRecording();
      else startRecording();
      return;
    }
    if (countdown > 0) {
      clearTimer();
      return;
    }
    if (timerSec === 0) {
      handleCapture();
      return;
    }
    setCountdown(timerSec);
    let left = timerSec;
    timerRef.current = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearTimer();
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

  const isDefaultCaptionStyle = !customColors?.enabled && (!theme || theme.id === "standard");
  const hasOverlayStyle = caption.trim().length > 0 && !isDefaultCaptionStyle;
  const themePrefix = theme?.prefix?.trim() || "";
  const activeFrame = CAMERA_FRAMES.find((f) => f.id === frameId) || CAMERA_FRAMES[0];

  const filterCss = getFilterCss(filterId);

  return (
    <div className="flex flex-col items-center gap-5">
      {screenFlash && (
        <div className="pointer-events-none fixed inset-0 z-[100] bg-white opacity-95" />
      )}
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
        className={`relative aspect-square w-[min(92vw,390px)] overflow-hidden rounded-[56px] bg-[#1f2937] shadow-lg shadow-black/10 transition ${
          isDraggingOver ? "ring-4 ring-[#FFD233]" : ""
        }`}
      >
        {/* Camera-only corner controls (hidden on post-capture Send screen) */}
        {!previewUrl && !isVideo && (
          <>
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

            <button
              type="button"
              onClick={handleCycleZoom}
              aria-label="Mức zoom"
              title="Đổi mức zoom (1x / 1.5x / 2x)"
              className="absolute bottom-5 left-1/2 z-20 flex h-9 -translate-x-1/2 items-center justify-center rounded-full bg-black/30 px-3 text-xs font-bold text-white backdrop-blur-md transition hover:bg-black/45"
            >
              {zoom.toFixed(zoom % 1 === 0 ? 0 : 1)}x
            </button>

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
          </>
        )}

        {/* Recording indicator */}
        {recording && (
          <div className="pointer-events-none absolute left-1/2 top-5 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-rose-600/90 px-3 py-1 text-xs font-bold text-white backdrop-blur-md">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
            <span>0:{String(recordSec).padStart(2, "0")} / 0:15</span>
          </div>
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
                  className={`h-full w-full select-none ${skipCrop ? "object-contain bg-black" : "object-cover"}`}
                  style={{
                    transform: `translate(${offset.x}%, ${offset.y}%) scale(${zoom * (flipH ? -1 : 1)}, ${zoom * (flipV ? -1 : 1)}) rotate(${rotate}deg)`,
                    transformOrigin: "center",
                    filter: filterCss,
                  }}
                />
              </div>
            )}

            {/* Cosmetic camera frame overlay */}
            {frameId !== "none" && (
              <div
                className="pointer-events-none absolute inset-0 z-[5] rounded-[56px]"
                style={activeFrame.style}
              />
            )}

            {/* Inline caption pill right inside photo */}
            <div className="absolute inset-x-4 bottom-5 z-10 flex justify-center">
              <div
                className={`flex max-w-[90%] items-center gap-1 rounded-full px-4 py-2 text-sm font-semibold backdrop-blur-md transition ${
                  hasOverlayStyle ? "shadow-xl" : "bg-black/30 text-white"
                }`}
                style={hasOverlayStyle ? buildOverlayStyle(theme, customColors) : undefined}
              >
                {themePrefix && !caption.trim().startsWith(themePrefix) && (
                  <span className="shrink-0">{themePrefix}</span>
                )}
                <input
                  type="text"
                  maxLength={100}
                  value={caption}
                  onChange={(e) => onCaptionChange(e.target.value)}
                  onPointerDown={(e) => e.stopPropagation()}
                  placeholder="Nhập tin nhắn..."
                  size={Math.max(11, Math.min(26, (caption || "Nhập tin nhắn...").length))}
                  className="min-w-0 bg-transparent text-center text-sm font-semibold outline-none placeholder:text-white/80"
                />
              </div>
            </div>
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

      {/* Live Camera Mode Toggle & Filter Bar */}
      {!previewUrl && (
        <div className="-mt-2 flex flex-col items-center gap-2">
          {showFilters && captureMode === "photo" && (
            <div className="no-scrollbar flex max-w-[92vw] items-center gap-1.5 overflow-x-auto pb-0.5">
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
          <div className="theme-pill inline-flex items-center gap-1 rounded-full p-1 text-[11px] font-bold">
            {[
              { id: "photo", label: "Ảnh" },
              { id: "video", label: "Video" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={recording}
                onClick={() => {
                  clearTimer();
                  setCaptureMode(m.id);
                }}
                className={`rounded-full px-3 py-1 transition disabled:opacity-50 ${
                  captureMode === m.id ? "bg-[#FFD233] text-zinc-950" : "theme-muted"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Minimalist 3-Button Bar — clean locket-dio.com/locket style */}
      <div className="flex w-full max-w-[290px] items-center justify-between">
        {previewUrl ? (
          <>
            <button
              type="button"
              onClick={onClear}
              disabled={sending}
              aria-label="Huỷ"
              title="Huỷ / Chụp lại"
              className="flex h-12 w-12 items-center justify-center rounded-full transition hover:opacity-70 disabled:opacity-40"
            >
              <X className="h-8 w-8 stroke-[2]" />
            </button>

            <button
              type="button"
              onClick={onSend}
              disabled={sending}
              aria-label="Gửi lên Locket"
              title="Gửi lên Locket"
              className="theme-pill flex h-[84px] w-[84px] items-center justify-center rounded-full shadow-sm transition hover:opacity-90 active:scale-95 disabled:opacity-60"
            >
              {sending ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : (
                <Send className="h-8 w-8 stroke-[1.9]" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTools}
              disabled={sending}
              aria-label="Chỉnh màu và bộ lọc"
              title="Tuỳ chỉnh màu chữ & bộ lọc"
              className={`flex h-12 w-12 items-center justify-center rounded-full transition hover:opacity-75 disabled:opacity-40 ${
                showTools || filterId !== "none" || customColors?.enabled ? "text-amber-500" : ""
              }`}
            >
              <Sparkles className="h-7 w-7 stroke-[1.9]" />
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
              aria-label={
                !cameraActive
                  ? "Mở camera"
                  : captureMode === "video"
                    ? recording
                      ? "Dừng quay"
                      : "Quay video"
                    : "Chụp ảnh"
              }
              title={
                !cameraActive
                  ? "Mở camera"
                  : captureMode === "video"
                    ? recording
                      ? "Dừng quay"
                      : "Quay video (tối đa 15s)"
                    : "Chụp ảnh"
              }
              className="flex h-[80px] w-[80px] items-center justify-center rounded-full border-[4.5px] p-1.5 shadow-sm transition active:scale-95"
              style={{ borderColor: captureMode === "video" ? "#EF4444" : "var(--shutter-ring)" }}
            >
              {captureMode === "video" ? (
                <span
                  className={`transition-all ${
                    recording
                      ? "h-7 w-7 rounded-md bg-rose-500"
                      : "h-full w-full rounded-full bg-rose-500"
                  }`}
                />
              ) : (
                <span
                  className="h-full w-full rounded-full border border-black/10"
                  style={{ backgroundColor: "var(--shutter-inner)" }}
                />
              )}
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
