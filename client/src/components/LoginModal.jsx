import { useState } from "react";
import { AlertTriangle, Eye, EyeOff, Heart, Loader2, Sparkles, X } from "lucide-react";
import { login } from "../services/api.js";

export default function LoginModal({
  open,
  mode = "standalone",
  apiKeyConfigured,
  savedApiKey = "",
  onClose,
  onSuccess,
  onDemo,
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const isStandalone = mode === "standalone";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    const effectiveKey = String(savedApiKey || import.meta.env.VITE_LOCKET_FIREBASE_API_KEY || "").trim();
    if (isStandalone && !effectiveKey) {
      setError(
        "Chưa có Firebase API Key. Vui lòng đặt key 1 lần trong Menu → Firebase API Key (hoặc dùng chế độ Demo)."
      );
      return;
    }

    setLoading(true);
    try {
      const { user } = await login(email.trim(), password, { mode, apiKey: effectiveKey });
      onSuccess({ ...user, isDemo: false });
      setPassword("");
      onClose();
    } catch (err) {
      setError(err.message || "Đăng nhập không thành công.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="theme-card relative w-full max-w-sm rounded-[32px] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="theme-pill absolute right-4 top-4 rounded-full p-2 transition hover:opacity-80"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#FFB800] to-[#FF8A00] text-white shadow-lg shadow-amber-500/25">
            <Heart className="h-6 w-6 fill-white" />
          </div>
          <h2 className="font-display text-xl font-bold">Đăng Nhập Locket Tuco</h2>
          <p className="theme-muted text-xs">Đăng ảnh & video trực tiếp từ trình duyệt</p>
        </div>

        {!isStandalone && !apiKeyConfigured && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-600">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Server chưa cấu hình <code>LOCKET_FIREBASE_API_KEY</code> trong <code>server/.env</code>.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="theme-muted mb-1 block text-xs font-medium">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              autoComplete="email"
              className="theme-input w-full rounded-2xl px-4 py-3 text-sm outline-none transition focus:ring-2 focus:ring-amber-400/60"
            />
          </div>

          <div>
            <label className="theme-muted mb-1 block text-xs font-medium">Mật khẩu</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="theme-input w-full rounded-2xl px-4 py-3 pr-11 text-sm outline-none transition focus:ring-2 focus:ring-amber-400/60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="theme-muted absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 hover:opacity-80"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-500">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="theme-accent-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold shadow-md transition hover:brightness-110 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Đăng Nhập
          </button>
        </form>

        <div className="theme-muted my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider">
          <div className="h-px flex-1" style={{ backgroundColor: "var(--border-color)" }} />
          <span>hoặc</span>
          <div className="h-px flex-1" style={{ backgroundColor: "var(--border-color)" }} />
        </div>

        <button
          type="button"
          onClick={() => {
            onDemo();
            onClose();
          }}
          className="theme-pill flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold transition hover:opacity-85"
        >
          <Sparkles className="h-4 w-4 text-amber-500" />
          Dùng thử chế độ Demo
        </button>

        <p className="theme-muted mt-4 text-center text-[11px] leading-relaxed">
          {isStandalone
            ? "Mật khẩu gửi thẳng tới Firebase Auth của Google, không qua server trung gian."
            : "Mật khẩu gửi tới Firebase Auth qua backend nội bộ, không lưu trên server."}
        </p>
      </div>
    </div>
  );
}
