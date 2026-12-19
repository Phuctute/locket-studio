export const PHOTO_FILTERS = [
  { id: "none", label: "Gốc", css: "none" },
  { id: "warm", label: "Ấm áp", css: "sepia(0.28) saturate(1.22) brightness(1.04)" },
  { id: "vintage", label: "Phim cũ", css: "sepia(0.45) contrast(0.95) brightness(0.96) saturate(0.85)" },
  { id: "vivid", label: "Rực rỡ", css: "saturate(1.42) contrast(1.08)" },
  { id: "bw", label: "Trắng đen", css: "grayscale(1) contrast(1.1)" },
];

export const getFilterCss = (filterId) =>
  PHOTO_FILTERS.find((f) => f.id === filterId)?.css || "none";

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không thể đọc dữ liệu ảnh."));
    img.src = src;
  });

const canvasToBlob = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));

/**
 * Crop ảnh bất kỳ về hình vuông 1:1 chuẩn Locket bằng HTML5 Canvas.
 * offsetX, offsetY tính theo % kích thước khung (-50..50).
 */
export const cropImageToSquareWebp = async (
  file,
  {
    zoom = 1,
    offsetX = 0,
    offsetY = 0,
    filter = "none",
    rotate = 0,
    flipH = false,
    flipV = false,
    skipCrop = false,
    size = 1920,
  } = {}
) => {
  if (skipCrop && filter === "none" && !rotate && !flipH && !flipV) {
    return file;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const canvas = document.createElement("canvas");
    if (skipCrop) {
      const ratio = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
      const swapped = Math.abs(rotate % 180) === 90;
      canvas.width = Math.round((swapped ? img.naturalHeight : img.naturalWidth) * ratio);
      canvas.height = Math.round((swapped ? img.naturalWidth : img.naturalHeight) * ratio);
      const ctx = canvas.getContext("2d");
      ctx.filter = getFilterCss(filter);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotate * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      const drawW = img.naturalWidth * ratio;
      const drawH = img.naturalHeight * ratio;
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.filter = "none";
    } else {
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");

      const baseScale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
      const scale = baseScale * Math.max(1, zoom);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;

      const maxPanX = Math.max(0, (drawW - size) / 2);
      const maxPanY = Math.max(0, (drawH - size) / 2);
      const clampedX = Math.max(-maxPanX, Math.min(maxPanX, (offsetX / 100) * size));
      const clampedY = Math.max(-maxPanY, Math.min(maxPanY, (offsetY / 100) * size));

      ctx.fillStyle = "#09090b";
      ctx.fillRect(0, 0, size, size);
      ctx.filter = getFilterCss(filter);
      ctx.translate(size / 2 + clampedX, size / 2 + clampedY);
      ctx.rotate((rotate * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.filter = "none";
    }

    let blob = await canvasToBlob(canvas, "image/webp", 0.9);
    if (!blob || blob.type !== "image/webp") {
      blob = await canvasToBlob(canvas, "image/jpeg", 0.9);
    }
    if (!blob) throw new Error("Không thể xuất ảnh đã crop.");

    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], `locket_${Date.now()}.${ext}`, { type: blob.type });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

export const createSmallThumbDataUrl = (file, size = 128) =>
  new Promise((resolve) => {
    if (!file?.type?.startsWith("image/")) {
      resolve("");
      return;
    }
    const url = URL.createObjectURL(file);
    loadImage(url)
      .then((img) => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      })
      .catch(() => resolve(""))
      .finally(() => URL.revokeObjectURL(url));
  });
