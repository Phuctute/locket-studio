import { useState } from "react";
import { ArrowLeft, Loader2, MessageCircle, RefreshCw, Send } from "lucide-react";

const formatShortTime = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return "Vừa xong";
  if (diffMin < 60) return `${diffMin}p`;
  if (diffMin < 1440) return `${Math.floor(diffMin / 60)}g`;
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
};

export default function ChatView({
  user,
  conversations = [],
  activeConv,
  messages = [],
  loading = false,
  messagesLoading = false,
  onRefresh,
  onSelectConv,
  onBack,
  onSendMessage,
  onOpenLogin,
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  if (!user || user.isDemo) {
    return (
      <div className="flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
        <div className="theme-pill flex h-14 w-14 items-center justify-center rounded-full">
          <MessageCircle className="h-6 w-6 opacity-60" />
        </div>
        <p className="font-display text-lg font-bold">Tin nhắn Locket Tuco</p>
        <p className="theme-muted text-xs">
          Đăng nhập bằng tài khoản Locket thật để xem và trả lời tin nhắn.
        </p>
        <button
          type="button"
          onClick={onOpenLogin}
          className="theme-accent-btn mt-1 rounded-full px-6 py-2.5 text-sm font-bold shadow-sm"
        >
          Đăng nhập
        </button>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activeConv?.peer?.uid || sending) return;
    setSending(true);
    try {
      await onSendMessage(activeConv.peer.uid, text);
      setDraft("");
    } finally {
      setSending(false);
    }
  };

  if (activeConv) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-24 pt-1">
        <div className="mb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Quay lại"
            className="theme-pill rounded-full p-2"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="theme-pill h-9 w-9 shrink-0 overflow-hidden rounded-full">
            {activeConv.peer.avatar ? (
              <img src={activeConv.peer.avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs font-bold">
                {(activeConv.peer.name || "?")[0].toUpperCase()}
              </div>
            )}
          </div>
          <p className="font-display flex-1 truncate text-base font-bold">
            {activeConv.peer.name}
          </p>
        </div>

        <div className="theme-elevated flex min-h-[320px] flex-1 flex-col gap-2 overflow-y-auto rounded-[28px] p-3">
          {messagesLoading ? (
            <div className="theme-muted flex flex-1 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <p className="theme-muted my-auto text-center text-xs">Chưa có tin nhắn nào.</p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id || `${m.timestamp}-${m.text}`}
                className={`flex ${m.isMe ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[78%] break-words rounded-2xl px-3.5 py-2 text-sm ${
                    m.isMe ? "bg-[#FFD233] text-zinc-950" : "theme-pill"
                  }`}
                >
                  <p>{m.text}</p>
                  {m.reaction && <span className="mt-0.5 block text-xs">{m.reaction}</span>}
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Nhập tin nhắn..."
            className="theme-input flex-1 rounded-full px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-amber-400/60"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Gửi tin nhắn"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFD233] text-zinc-950 transition hover:brightness-95 disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 pb-24 pt-1">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">Tin nhắn</h2>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="theme-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition hover:opacity-80 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </button>
      </div>

      {loading && conversations.length === 0 ? (
        <div className="theme-muted flex flex-1 items-center justify-center gap-2 text-sm">
          <Loader2 className="h-5 w-5 animate-spin" />
          Đang tải hội thoại...
        </div>
      ) : conversations.length === 0 ? (
        <p className="theme-muted py-12 text-center text-sm">Chưa có cuộc hội thoại nào.</p>
      ) : (
        <div className="space-y-2">
          {conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectConv(c)}
              className="theme-elevated flex w-full items-center gap-3 rounded-2xl p-3 text-left transition hover:opacity-90"
            >
              <div className="theme-pill h-11 w-11 shrink-0 overflow-hidden rounded-full">
                {c.peer.avatar ? (
                  <img src={c.peer.avatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sm font-bold">
                    {(c.peer.name || "?")[0].toUpperCase()}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold">{c.peer.name}</p>
                  <span className="theme-muted shrink-0 text-[11px]">
                    {formatShortTime(c.latestTimestamp)}
                  </span>
                </div>
                <p className="theme-muted truncate text-xs">
                  {c.latestText || "Chưa có tin nhắn"}
                </p>
              </div>
              {!c.isRead && (
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#FFD233]" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
