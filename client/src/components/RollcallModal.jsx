import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";

const getCurrentIsoWeek = () => {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return { week: Math.ceil(((d - yearStart) / 86400000 + 1) / 7), year: d.getUTCFullYear() };
};

export default function RollcallModal({ open, onClose, onFetch }) {
  const [cursor, setCursor] = useState(getCurrentIsoWeek);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !onFetch) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    onFetch(cursor)
      .then((res) => {
        if (!cancelled) setPosts(Array.isArray(res?.posts) ? res.posts : []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Không tải được Rollcall.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, cursor.week, cursor.year]);

  if (!open) return null;

  const shiftWeek = (delta) => {
    let week = cursor.week + delta;
    let year = cursor.year;
    if (week < 1) {
      week = 52;
      year -= 1;
    } else if (week > 52) {
      week = 1;
      year += 1;
    }
    setCursor({ week, year });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto"
      style={{ backgroundColor: "var(--bg-page)" }}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-4">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Rollcall tuần</h2>
          <button type="button" onClick={onClose} className="theme-pill rounded-full p-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="theme-elevated mb-4 flex items-center justify-between rounded-2xl p-2">
          <button type="button" onClick={() => shiftWeek(-1)} className="theme-pill rounded-full p-1.5">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-display text-sm font-bold">
            Tuần {cursor.week} / {cursor.year}
          </span>
          <button type="button" onClick={() => shiftWeek(1)} className="theme-pill rounded-full p-1.5">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="theme-muted flex flex-1 items-center justify-center gap-2 text-sm">
            <Loader2 className="h-5 w-5 animate-spin" />
            Đang tải Rollcall...
          </div>
        ) : error ? (
          <p className="py-12 text-center text-xs text-rose-500">{error}</p>
        ) : posts.length === 0 ? (
          <p className="theme-muted py-12 text-center text-sm">Chưa có bài Rollcall tuần này.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {posts.map((p, idx) => {
              const items = Array.isArray(p.items) ? p.items : [];
              const first = items[0] || p;
              const img = first?.main_url || first?.thumbnail_url || first?.image_url || "";
              return (
                <div key={p.uid || idx} className="theme-elevated overflow-hidden rounded-2xl">
                  {img ? (
                    <img src={img} alt="" className="aspect-square w-full object-cover" />
                  ) : (
                    <div className="theme-pill flex aspect-square items-center justify-center text-xs">
                      Rollcall
                    </div>
                  )}
                  {p.user?.first_name && (
                    <p className="truncate px-2.5 py-2 text-xs font-semibold">
                      {p.user.first_name} {p.user.last_name || ""}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
