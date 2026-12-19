import { useState } from "react";
import { AlertTriangle, Eye, EyeOff, Loader2, Sparkles, X } from "lucide-react";
import { login } from "../services/api.js";

export default function LoginModal({
  open,
  mode = "standalone",
  apiKeyConfigured,
  savedApiKey = "",
  onSaveApiKey,
  onClose,
  onSuccess,
  onDemo,
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [apiKey, setApiKey] = useState(savedApiKey);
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
    if (isStandalone && !apiKey.trim()) {
      setError("Vui lòng nhập Locket Firebase API Key (chỉ cần nhập 1 lần trên thiết bị này).");
      return;
    }
    setLoading(true);
    try {
      if (isStandalone && onSaveApiKey) {
        onSaveApiKey(apiKey.trim());
      }
      const { user } = await login(email.trim(), password, { mode, apiKey: apiKey.trim() });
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-white/10 bg-[#141418]/95 p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute right-4 top-4 rounded-full p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFB800] to-[#FF8A00] text-lg font-black text-zinc-950 shadow-lg shadow-amber-500/20">
            L
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Đăng nhập Locket</h2>
            <p className="text-xs text-zinc-400">Kết nối tài khoản để đăng ảnh & video trực tiếp</p>
          </div>
        </div>

        {!isStandalone && !apiKeyConfigured && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <p>
              Server chưa cấu hình <code className="rounded bg-black/30 px-1">LOCKET_FIREBASE_API_KEY</code> trong{" "}
              <code className="rounded bg-black/30 px-1">server/.env</code>. Bạn có thể dùng thử ngay bằng chế độ Demo bên dưới.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isStandalone && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Locket Firebase API Key
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-amber-400/60"
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Chế độ web độc lập: lưu cục bộ trong trình duyệt, gửi thẳng tới Firebase & Locket.
              </p>
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Email Locket</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-amber-400/60"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Mật khẩu</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 pr-11 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-amber-400/60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] py-3 text-sm font-bold text-zinc-950 transition hover:brightness-110 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Đăng nhập ngay
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-zinc-500">
          <div className="h-px flex-1 bg-white/10" />
          <span>hoặc</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <button
          type="button"
          onClick={() => {
            onDemo();
            onClose();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
        >
          <Sparkles className="h-4 w-4 text-amber-400" />
          Dùng thử chế độ Demo
        </button>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-zinc-500">
          {isStandalone
            ? "Mật khẩu được gửi trực tiếp từ trình duyệt tới Firebase Auth của Google, không qua máy chủ trung gian."
            : "Mật khẩu được gửi trực tiếp tới Firebase Auth qua backend nội bộ của bạn, không lưu lại trên server."}
        </p>
      </div>
    </div>
  );
}
