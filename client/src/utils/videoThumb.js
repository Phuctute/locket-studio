const waitForEvent = (el, eventName, timeoutMs = 8000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Quá thời gian xử lý video trên trình duyệt."));
    }, timeoutMs);
    const onOk = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error("Không thể đọc khung hình từ video này."));
    };
    const cleanup = () => {
      clearTimeout(timer);
      el.removeEventListener(eventName, onOk);
      el.removeEventListener("error", onErr);
    };
    el.addEventListener(eventName, onOk, { once: true });
    el.addEventListener("error", onErr, { once: true });
  });

export const extractVideoThumbnail = async (file) => {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.src = objectUrl;

  try {
    await waitForEvent(video, "loadedmetadata");
    const targetTime = Number.isFinite(video.duration) && video.duration > 0
      ? Math.min(0.5, video.duration / 2)
      : 0;
    if (targetTime > 0) {
      video.currentTime = targetTime;
      await waitForEvent(video, "seeked");
    } else if (video.readyState < 2) {
      await waitForEvent(video, "loadeddata");
    }

    const srcW = video.videoWidth || 320;
    const srcH = video.videoHeight || 320;
    const maxW = 320;
    const scale = Math.min(1, maxW / srcW);
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, width, height);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (!blob) throw new Error("Không thể tạo thumbnail từ video.");
    return blob;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
};
