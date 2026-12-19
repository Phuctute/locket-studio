import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Flame, Loader2, RefreshCw, User } from "lucide-react";

const DAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

const toDayKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function StreakCalendarView({
  user,
  moments = [],
  loading = false,
  hasMore = false,
  onLoadMore,
  onRefresh,
  onSelectMoment,
  onOpenLogin,
}) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDayKey, setSelectedDayKey] = useState(null);

  const { momentsByDay, streak } = useMemo(() => {
    const grouped = new Map();
    for (const m of moments) {
      const raw = m.date || m.timestamp;
      if (!raw) continue;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) continue;
      const key = toDayKey(d);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(m);
    }

    let currentStreak = 0;
    const probe = new Date();
    if (!grouped.has(toDayKey(probe))) {
      probe.setDate(probe.getDate() - 1);
    }
    while (grouped.has(toDayKey(probe))) {
      currentStreak += 1;
      probe.setDate(probe.getDate() - 1);
    }

    return { momentsByDay: grouped, streak: currentStreak };
  }, [moments]);

  if (!user) {
    return (
      <div className="flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
        <div className="theme-pill flex h-14 w-14 items-center justify-center rounded-full">
          <User className="h-6 w-6 opacity-60" />
        </div>
        <p className="font-display text-lg font-bold">Lịch chuỗi Locket Tuco</p>
        <p className="theme-muted text-xs">Đăng nhập để xem chuỗi ngày đăng và lịch khoảnh khắc của bạn.</p>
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

  const firstDayOfMonth = new Date(cursor.year, cursor.month, 1);
  const startWeekday = firstDayOfMonth.getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startWeekday; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

  const monthLabel = `tháng ${cursor.month + 1} năm ${cursor.year}`;
  const todayKey = toDayKey(new Date());

  const shiftMonth = (delta) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-24 pt-1">
      {/* Profile card */}
      <div className="theme-elevated flex items-center justify-between rounded-[28px] p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="theme-pill h-14 w-14 shrink-0 overflow-hidden rounded-full ring-2 ring-[#FFD233]">
            {user.profilePicture ? (
              <img src={user.profilePicture} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="font-display flex h-full w-full items-center justify-center text-lg font-bold">
                {(user.displayName || user.email || "T")[0].toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="font-display truncate text-lg font-bold">{user.displayName || "Locket User"}</p>
            {user.username ? (
              <a
                href={`https://locket.cam/${encodeURIComponent(user.username)}`}
                target="_blank"
                rel="noreferrer"
                className="theme-muted text-xs hover:underline"
              >
                @{user.username}
              </a>
            ) : (
              <p className="theme-muted truncate text-xs">{user.email}</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Đồng bộ lịch"
          className="theme-pill rounded-full p-2.5 transition hover:opacity-80 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        </button>
      </div>

      {/* Streak & stats pills */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="theme-elevated flex items-center justify-center gap-2 rounded-2xl py-3">
          <Flame className="h-5 w-5 text-amber-500" />
          <span className="font-display text-base font-bold">{streak} ngày chuỗi</span>
        </div>
        <div className="theme-elevated flex items-center justify-center gap-2 rounded-2xl py-3">
          <span className="font-display text-base font-bold">{moments.length} khoảnh khắc</span>
        </div>
      </div>

      {/* Monthly calendar */}
      <div className="theme-elevated rounded-[28px] p-4">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Tháng trước"
            className="theme-pill rounded-full p-1.5"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="font-display text-sm font-bold capitalize">{monthLabel}</h2>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Tháng sau"
            className="theme-pill rounded-full p-1.5"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold">
          {DAY_LABELS.map((lbl) => (
            <span key={lbl} className="theme-muted">
              {lbl}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((day, idx) => {
            if (!day) return <span key={`e-${idx}`} />;
            const key = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const dayMoments = momentsByDay.get(key) || [];
            const count = dayMoments.length;
            const isToday = key === todayKey;
            const isSelected = key === selectedDayKey;

            return (
              <button
                key={key}
                type="button"
                disabled={count === 0}
                onClick={() => {
                  if (count === 1) {
                    onSelectMoment(dayMoments[0]);
                  } else if (count > 1) {
                    setSelectedDayKey(isSelected ? null : key);
                  }
                }}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-2xl text-xs font-semibold transition ${
                  count > 0
                    ? `bg-[#FFD233]/90 text-zinc-950 shadow-sm hover:brightness-95 ${
                        isSelected ? "ring-2 ring-zinc-900" : ""
                      }`
                    : isToday
                      ? "ring-2 ring-[#FFD233]"
                      : "theme-pill opacity-70"
                }`}
              >
                <span>{day}</span>
                {count > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-zinc-900 px-1 text-[9px] font-bold text-white">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Multi-moment day picker */}
        {selectedDayKey && (momentsByDay.get(selectedDayKey) || []).length > 1 && (
          <div className="mt-4 border-t pt-3" style={{ borderColor: "var(--border-color)" }}>
            <p className="theme-muted mb-2 text-xs font-semibold">
              Ngày {selectedDayKey.split("-").reverse().join("/")} ({momentsByDay.get(selectedDayKey).length} ảnh)
            </p>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {momentsByDay.get(selectedDayKey).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMoment(m)}
                  className="theme-pill h-16 w-16 shrink-0 overflow-hidden rounded-2xl transition hover:opacity-85"
                >
                  {m.thumb ? (
                    <img src={m.thumb} alt="" className="h-full w-full object-cover" />
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {hasMore && onLoadMore && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={loading}
          className="theme-pill mx-auto rounded-full px-5 py-2 text-xs font-semibold transition hover:opacity-85 disabled:opacity-50"
        >
          {loading ? "Đang tải..." : "Tải thêm khoảnh khắc cũ (tính đủ chuỗi)"}
        </button>
      )}
    </div>
  );
}
