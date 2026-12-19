export const OVERLAY_THEMES = [
  {
    id: "standard",
    label: "Kính mờ",
    type: "standard",
    colors: [],
    textColor: "#FFFFFF",
    previewBg: "rgba(255, 255, 255, 0.18)",
  },
  {
    id: "gold",
    label: "Locket Gold",
    type: "gradient",
    colors: ["#FFB800", "#FF8A00"],
    textColor: "#18181B",
    previewBg: "linear-gradient(135deg, #FFB800, #FF8A00)",
  },
  {
    id: "sunset",
    label: "Hoàng hôn",
    type: "gradient",
    colors: ["#FF512F", "#DD2476"],
    textColor: "#FFFFFF",
    previewBg: "linear-gradient(135deg, #FF512F, #DD2476)",
  },
  {
    id: "ocean",
    label: "Đại dương",
    type: "gradient",
    colors: ["#2193B0", "#6DD5ED"],
    textColor: "#FFFFFF",
    previewBg: "linear-gradient(135deg, #2193B0, #6DD5ED)",
  },
  {
    id: "lavender",
    label: "Tím pastel",
    type: "gradient",
    colors: ["#8E2DE2", "#4A00E0"],
    textColor: "#FFFFFF",
    previewBg: "linear-gradient(135deg, #8E2DE2, #4A00E0)",
  },
  {
    id: "matcha",
    label: "Matcha",
    type: "gradient",
    colors: ["#56AB2F", "#A8E063"],
    textColor: "#18181B",
    previewBg: "linear-gradient(135deg, #56AB2F, #A8E063)",
  },
  {
    id: "time",
    label: "Thời gian",
    type: "time",
    colors: [],
    textColor: "#FFFFFF",
    prefix: "🕒 ",
    previewBg: "rgba(24, 24, 27, 0.72)",
  },
  {
    id: "location",
    label: "Vị trí",
    type: "location",
    colors: [],
    textColor: "#FFFFFF",
    prefix: "📍 ",
    previewBg: "rgba(24, 24, 27, 0.72)",
  },
  {
    id: "music",
    label: "Âm nhạc",
    type: "music",
    colors: [],
    textColor: "#FFFFFF",
    prefix: "🎵 ",
    previewBg: "rgba(24, 24, 27, 0.72)",
  },
  {
    id: "review",
    label: "Đánh giá",
    type: "review",
    colors: [],
    textColor: "#FFFFFF",
    prefix: "⭐ ",
    previewBg: "rgba(24, 24, 27, 0.72)",
  },
  {
    id: "weather",
    label: "Thời tiết",
    type: "weather",
    colors: [],
    textColor: "#FFFFFF",
    prefix: "🌤️ ",
    previewBg: "rgba(24, 24, 27, 0.72)",
  },
  {
    id: "streak",
    label: "Chuỗi",
    type: "streak",
    colors: ["#FFB800", "#FF512F"],
    textColor: "#FFFFFF",
    prefix: "🔥 ",
    previewBg: "linear-gradient(135deg, #FFB800, #FF512F)",
  },
];

export const QUICK_EMOJIS = ["🔥", "❤️", "🥺", "✨", "☕", "🎉", "🌙", "📸"];

export const getCurrentTimeLabel = () => {
  const now = new Date();
  return now.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false });
};

export const buildOverlayStyle = (theme, customColors) => {
  if (customColors?.enabled) {
    return {
      background: `linear-gradient(135deg, ${customColors.bgStart}, ${customColors.bgEnd})`,
      color: customColors.text,
    };
  }
  if (theme.colors?.length >= 2) {
    return {
      background: `linear-gradient(135deg, ${theme.colors[0]}, ${theme.colors[1]})`,
      color: theme.textColor,
    };
  }
  if (theme.colors?.length === 1) {
    return {
      backgroundColor: theme.colors[0],
      color: theme.textColor,
    };
  }
  return {
    backgroundColor: "rgba(18, 18, 22, 0.58)",
    color: theme.textColor || "#FFFFFF",
    backdropFilter: "blur(14px)",
    WebkitBackdropFilter: "blur(14px)",
    border: "1px solid rgba(255, 255, 255, 0.16)",
  };
};
