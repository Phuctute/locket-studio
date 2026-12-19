import { useEffect, useState } from "react";
import { Ban, Check, Loader2, RefreshCw, Search, UserMinus, UserPlus, X } from "lucide-react";

export default function FriendsSheet({
  open,
  onClose,
  friends = [],
  requests = { incoming: [], outgoing: [] },
  loading = false,
  onSync,
  onLookup,
  onSendRequest,
  onAcceptRequest,
  onRemoveFriend,
  onBlockFriend,
  onFilterMomentsByFriend,
}) {
  const [tab, setTab] = useState("friends"); // "friends" | "requests" | "search"
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [foundUser, setFoundUser] = useState(null);
  const [searchError, setSearchError] = useState("");
  const [busyUid, setBusyUid] = useState("");

  useEffect(() => {
    if (open && onSync) onSync();
  }, [open]);

  if (!open) return null;

  const filteredFriends = friends.filter((f) => {
    const q = query.trim().toLowerCase();
    if (!q || tab !== "friends") return true;
    return (
      String(f.name || "").toLowerCase().includes(q) ||
      String(f.username || "").toLowerCase().includes(q)
    );
  });

  const handleLookup = async (e) => {
    e.preventDefault();
    const q = query.trim().replace(/^@/, "");
    if (!q || !onLookup) return;
    setSearching(true);
    setFoundUser(null);
    setSearchError("");
    try {
      const profile = await onLookup(q);
      setFoundUser(profile);
    } catch (err) {
      setSearchError(err.message || "Không tìm thấy người dùng.");
    } finally {
      setSearching(false);
    }
  };

  const runAction = async (uid, fn) => {
    setBusyUid(uid);
    try {
      await fn();
    } finally {
      setBusyUid("");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="theme-card flex max-h-[82vh] w-full max-w-md flex-col rounded-t-[28px] p-5 shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Bạn bè ({friends.length})</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSync}
              disabled={loading}
              aria-label="Đồng bộ"
              className="theme-pill rounded-full p-2 transition hover:opacity-80 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button type="button" onClick={onClose} className="theme-pill rounded-full p-2">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mb-3 grid grid-cols-3 gap-1.5 text-xs font-semibold">
          {[
            { id: "friends", label: `Danh sách` },
            { id: "requests", label: `Lời mời (${requests.incoming?.length || 0})` },
            { id: "search", label: "Thêm bạn" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setSearchError("");
              }}
              className={`rounded-2xl py-2 transition ${
                tab === t.id ? "theme-accent-btn" : "theme-pill theme-muted"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "friends" && (
          <div className="flex flex-1 flex-col gap-2.5 overflow-hidden">
            <div className="relative">
              <Search className="theme-muted pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Lọc theo tên hoặc @username..."
                className="theme-input w-full rounded-full py-2 pl-8 pr-3 text-xs outline-none"
              />
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {filteredFriends.length === 0 ? (
                <p className="theme-muted py-8 text-center text-xs">Không có bạn bè phù hợp.</p>
              ) : (
                filteredFriends.map((f) => (
                  <div key={f.uid} className="theme-elevated flex items-center gap-2.5 rounded-2xl p-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (onFilterMomentsByFriend) onFilterMomentsByFriend(f);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      title="Xem khoảnh khắc của bạn này"
                    >
                      <div className="theme-pill h-10 w-10 shrink-0 overflow-hidden rounded-full">
                        {f.avatar ? (
                          <img src={f.avatar} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-bold">
                            {(f.name || "B")[0].toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{f.name}</p>
                        {f.username && <p className="theme-muted truncate text-[11px]">@{f.username}</p>}
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={busyUid === f.uid}
                      onClick={() => {
                        if (window.confirm(`Xoá kết bạn với ${f.name}?`)) {
                          runAction(f.uid, () => onRemoveFriend(f));
                        }
                      }}
                      title="Xoá bạn"
                      className="rounded-full p-2 text-amber-500 hover:bg-amber-500/15 disabled:opacity-40"
                    >
                      <UserMinus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busyUid === f.uid}
                      onClick={() => {
                        if (window.confirm(`Chặn ${f.name}?`)) {
                          runAction(f.uid, () => onBlockFriend(f));
                        }
                      }}
                      title="Chặn"
                      className="rounded-full p-2 text-rose-500 hover:bg-rose-500/15 disabled:opacity-40"
                    >
                      <Ban className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === "requests" && (
          <div className="flex-1 space-y-3 overflow-y-auto pr-1">
            <div>
              <p className="theme-muted mb-1.5 text-[11px] font-bold uppercase">
                Lời mời đến ({requests.incoming?.length || 0})
              </p>
              {(requests.incoming || []).length === 0 ? (
                <p className="theme-muted py-3 text-xs">Chưa có lời mời mới.</p>
              ) : (
                <div className="space-y-2">
                  {requests.incoming.map((f) => (
                    <div key={f.uid} className="theme-elevated flex items-center gap-2.5 rounded-2xl p-2.5">
                      <div className="theme-pill h-10 w-10 shrink-0 overflow-hidden rounded-full">
                        {f.avatar ? (
                          <img src={f.avatar} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs font-bold">
                            {(f.name || "B")[0].toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{f.name}</p>
                        {f.username && <p className="theme-muted text-[11px]">@{f.username}</p>}
                      </div>
                      <button
                        type="button"
                        disabled={busyUid === f.uid}
                        onClick={() => runAction(f.uid, () => onAcceptRequest(f))}
                        className="inline-flex items-center gap-1 rounded-full bg-[#FFD233] px-3 py-1.5 text-xs font-bold text-zinc-950"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Đồng ý
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="theme-muted mb-1.5 text-[11px] font-bold uppercase">
                Đã gửi ({requests.outgoing?.length || 0})
              </p>
              {(requests.outgoing || []).length === 0 ? (
                <p className="theme-muted py-3 text-xs">Chưa gửi lời mời nào.</p>
              ) : (
                <div className="space-y-2">
                  {requests.outgoing.map((f) => (
                    <div key={f.uid} className="theme-elevated flex items-center gap-2.5 rounded-2xl p-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{f.name}</p>
                        {f.username && <p className="theme-muted text-[11px]">@{f.username}</p>}
                      </div>
                      <span className="theme-muted text-[11px]">Đang chờ</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "search" && (
          <div className="space-y-3">
            <form onSubmit={handleLookup} className="flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nhập @username Locket..."
                className="theme-input flex-1 rounded-full px-4 py-2 text-xs outline-none"
              />
              <button
                type="submit"
                disabled={searching || !query.trim()}
                className="theme-accent-btn inline-flex items-center gap-1 rounded-full px-4 py-2 text-xs font-bold disabled:opacity-50"
              >
                {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                Tìm
              </button>
            </form>

            {searchError && <p className="text-center text-xs text-rose-500">{searchError}</p>}

            {foundUser && (
              <div className="theme-elevated flex items-center gap-3 rounded-2xl p-3">
                <div className="theme-pill h-12 w-12 shrink-0 overflow-hidden rounded-full">
                  {foundUser.avatar ? (
                    <img src={foundUser.avatar} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-sm font-bold">
                      {(foundUser.name || "U")[0].toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{foundUser.name}</p>
                  <p className="theme-muted truncate text-xs">@{foundUser.username || foundUser.uid}</p>
                </div>
                <button
                  type="button"
                  disabled={busyUid === foundUser.uid}
                  onClick={() => runAction(foundUser.uid, () => onSendRequest(foundUser))}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FFD233] px-3 py-1.5 text-xs font-bold text-zinc-950"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Kết bạn
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
