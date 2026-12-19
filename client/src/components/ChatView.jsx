import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Copy, Loader2, MessageCircle, Plus, RefreshCw, Send, Trash2, X } from "lucide-react";

const CHAT_QUICK_REACTIONS = ["💛", "💖", "🥰", "😂", "🔥", "💋", "🫶", "❤️", "😍", "💕"];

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
  friends = [],
  conversations = [],
  activeConv,
  messages = [],
  loading = false,
  messagesLoading = false,
  onRefresh,
  onRefreshMessages,
  onSelectConv,
  onStartChatWithFriend,
  onBack,
  onSendMessage,
  onDeleteMessage,
  onReactMessage,
  onCopyMessage,
  onOpenLogin,
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeMsgId, setActiveMsgId] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeConv?.id]);

  // Lightweight polling for active chat thread (stateless, no dangling server WS)
  useEffect(() => {
    if (!activeConv?.peer?.uid || !onRefreshMessages) return undefined;
    const id = setInterval(() => {
      onRefreshMessages(activeConv, { silent: true });
    }, 6000);
    return () => clearInterval(id);
  }, [activeConv?.id, activeConv?.peer?.uid]);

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
          {onRefreshMessages && (
            <button
              type="button"
              onClick={() => onRefreshMessages(activeConv)}
              disabled={messagesLoading}
              aria-label="Làm mới tin nhắn"
              className="theme-pill rounded-full p-2 transition hover:opacity-80 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${messagesLoading ? "animate-spin" : ""}`} />
            </button>
          )}
        </div>

        <div className="theme-elevated flex min-h-[320px] flex-1 flex-col gap-2 overflow-y-auto rounded-[28px] p-3">
          {messagesLoading ? (
            <div className="theme-muted flex flex-1 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <p className="theme-muted my-auto text-center text-xs">Chưa có tin nhắn nào.</p>
          ) : (
            messages.map((m) => {
              const mid = m.id || `${m.timestamp}-${m.text}`;
              const expanded = activeMsgId === mid;
              const convId = m.conversationId || activeConv.id;
              return (
                <div
                  key={mid}
                  className={`flex flex-col ${m.isMe ? "items-end" : "items-start"}`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveMsgId(expanded ? null : mid)}
                    className={`max-w-[78%] break-words rounded-2xl px-3.5 py-2 text-left text-sm transition ${
                      m.isMe ? "bg-[#FFD233] text-zinc-950" : "theme-pill"
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.reaction && <span className="mt-0.5 block text-xs">{m.reaction}</span>}
                  </button>
                  {expanded && m.id && convId && (
                    <div className="theme-card mt-1 flex max-w-[92%] flex-wrap items-center gap-1 rounded-2xl px-2 py-1 shadow-sm">
                      {!m.isMe && onReactMessage && (
                        <>
                          {CHAT_QUICK_REACTIONS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => {
                                const nextEmoji = m.reaction === emoji ? null : emoji;
                                onReactMessage(convId, m.id, nextEmoji);
                                setActiveMsgId(null);
                              }}
                              className="rounded-full px-1 py-0.5 text-sm transition hover:scale-125"
                            >
                              {emoji}
                            </button>
                          ))}
                        </>
                      )}
                      {onCopyMessage && m.text && (
                        <button
                          type="button"
                          onClick={() => {
                            onCopyMessage(m.text);
                            setActiveMsgId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold hover:bg-black/10"
                        >
                          <Copy className="h-3 w-3" />
                          Chép
                        </button>
                      )}
                      {m.isMe && onDeleteMessage && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteMessage(convId, m.id);
                            setActiveMsgId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/15"
                        >
                          <Trash2 className="h-3 w-3" />
                          Thu hồi
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          {activeConv.otherLastReadAt && messages.length > 0 && messages[messages.length - 1]?.isMe && (
            <p className="theme-muted pr-1 text-right text-[10px]">
              Đã xem · {formatShortTime(activeConv.otherLastReadAt)}
            </p>
          )}
          <div ref={endRef} />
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
        <div className="flex items-center gap-2">
          {onStartChatWithFriend && friends.length > 0 && (
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              aria-label="Nhắn tin mới"
              className="theme-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition hover:opacity-80"
            >
              {pickerOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              Mới
            </button>
          )}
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
      </div>

      {pickerOpen && friends.length > 0 && (
        <div className="theme-elevated rounded-2xl p-3">
          <p className="theme-muted mb-2 text-[11px] font-semibold">Chọn bạn bè để bắt đầu chat:</p>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
            {friends.map((f) => (
              <button
                key={f.uid}
                type="button"
                onClick={() => {
                  setPickerOpen(false);
                  onStartChatWithFriend(f);
                }}
                className="flex shrink-0 flex-col items-center gap-1"
              >
                <div className="theme-pill h-11 w-11 overflow-hidden rounded-full ring-2 ring-[#FFD233]/60">
                  {f.avatar ? (
                    <img src={f.avatar} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-bold">
                      {(f.name || "B")[0].toUpperCase()}
                    </div>
                  )}
                </div>
                <span className="max-w-[56px] truncate text-[10px] font-medium">
                  {(f.name || "").split(/\s+/).slice(-1)[0] || "Bạn"}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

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
