const QUOTES = [
  "Hôm nay nhẹ nhàng thôi.",
  "Sống chậm lại một chút để thấy điều đẹp đẽ.",
  "Chụp lại khoảnh khắc này trước khi nó trôi qua.",
  "Cà phê sáng và tâm trạng tích cực.",
  "Đôi khi im lặng là câu trả lời tốt nhất.",
  "Mỗi ngày là một cơ hội mới.",
  "Vui vẻ lên vì đời rất ngắn.",
  "Nhỏ bé nhưng đủ đầy.",
];

const WEATHER_CODE_LABEL = (code) => {
  if (code === 0) return "Trời quang";
  if ([1, 2].includes(code)) return "Ít mây";
  if (code === 3) return "Nhiều mây";
  if ([45, 48].includes(code)) return "Sương mù";
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return "Có mưa";
  if ([95, 96, 99].includes(code)) return "Dông bão";
  return "Dễ chịu";
};

const getPosition = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Trình duyệt không hỗ trợ định vị."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => reject(new Error("Không thể lấy vị trí. Hãy cấp quyền GPS.")),
      { timeout: 8000 }
    );
  });

export const fetchLiveWeatherLabel = async () => {
  const { lat, lon } = await getPosition();
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`
  );
  if (!res.ok) throw new Error("Không tải được dữ liệu thời tiết.");
  const data = await res.json();
  const temp = Math.round(data?.current_weather?.temperature ?? 0);
  const desc = WEATHER_CODE_LABEL(data?.current_weather?.weathercode);
  return `${temp}°C · ${desc}`;
};

export const fetchLiveLocationLabel = async () => {
  const { lat, lon } = await getPosition();
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=vi`
  );
  if (!res.ok) throw new Error("Không tải được địa điểm.");
  const data = await res.json();
  const a = data?.address || {};
  return a.suburb || a.city_district || a.town || a.city || a.state || "Vị trí hiện tại";
};

export const getBatteryLabel = async () => {
  if (typeof navigator.getBattery !== "function") {
    throw new Error("Thiết bị không hỗ trợ đọc % pin trên trình duyệt.");
  }
  const bat = await navigator.getBattery();
  const pct = Math.round((bat.level ?? 1) * 100);
  return `${pct}% ${bat.charging ? "⚡" : "🔋"}`;
};

export const getRandomQuote = () => QUOTES[Math.floor(Math.random() * QUOTES.length)];

export const CAMERA_FRAMES = [
  { id: "none", label: "Không khung", style: {} },
  { id: "gold", label: "Viền vàng", style: { boxShadow: "inset 0 0 0 6px #FFD233" } },
  { id: "white", label: "Polaroid", style: { boxShadow: "inset 0 0 0 10px rgba(255,255,255,0.9)" } },
  { id: "neon", label: "Neon", style: { boxShadow: "inset 0 0 0 4px #ec4899, inset 0 0 24px rgba(236,72,153,0.45)" } },
  { id: "film", label: "Film tối", style: { boxShadow: "inset 0 0 0 8px #09090b, inset 0 0 36px rgba(0,0,0,0.65)" } },
];
