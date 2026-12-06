import { CalendarRange, ChevronLeft, ChevronRight, Flag, ListTree, Search } from "lucide-react";
import Modal from "@/shared/components/Modal";
import { useTimeline } from "@/features/workspace/hooks/useTimeline";
import { AvatarStack, EmptyState } from "@/features/workspace/components/WorkspaceBits";

const STATE = {
  completed: { label: "Hoàn thành", bar: "bg-emerald-600" },
  in_progress: { label: "Đang thực hiện", bar: "bg-brand-500" },
  planned: { label: "Dự kiến", bar: "bg-slate-500" },
  overdue: { label: "Quá hạn", bar: "bg-rose-600" },
};
// Tên dính mép trái vùng cuộn để thanh dài vẫn đọc được khi kéo ngang (cần overflow-clip trên thanh).
const STICKY_LEFT = "sticky left-2 z-[1] w-fit max-w-[70%] min-w-0";
// Dưới ~4 ngày thì tên không lọt vào thanh: đặt ngay bên phải thanh.
const MIN_INLINE_SPAN = 4;

const FIELD = "rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink-soft outline-none focus:border-brand-400";

export default function TimelineTab({ page }) {
  const t = useTimeline({ groupId: page.groupId });
  const { calendar } = t;
  const columns = `repeat(${calendar.days.length}, ${calendar.dayWidth}px)`;
  const lastPage = Math.max(1, Math.ceil(t.total / t.pageSize));

  return (
    <section className="card-raised overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <span className="icon-tile h-9 w-9 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          <CalendarRange size={18} />
        </span>
        <h2 className="mr-auto font-display text-lg font-bold text-ink">Lịch cột mốc</h2>
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input className={`${FIELD} pl-9`} placeholder="Tìm cột mốc..." value={t.searchText} onChange={(e) => t.setSearchText(e.target.value)} />
        </div>
        <input type="date" className={FIELD} value={t.filterFrom || ""} onChange={(e) => t.setFilterFrom(e.target.value || null)} aria-label="Từ ngày" />
        <input type="date" className={FIELD} value={t.filterTo || ""} onChange={(e) => t.setFilterTo(e.target.value || null)} aria-label="Đến ngày" />
        <select aria-label="Sắp xếp theo hạn" className={FIELD} value={t.sortOrder} onChange={(e) => t.setSortOrder(e.target.value)}>
          <option value="newest">Hạn muộn trước</option>
          <option value="oldest">Hạn gần trước</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <button type="button" onClick={() => calendar.changeMonth(-1)} className="btn-icon size-9" aria-label="Tháng trước">
          <ChevronLeft size={18} />
        </button>
        <h3 className="min-w-28 text-center text-sm font-semibold text-ink" aria-live="polite">{calendar.label}</h3>
        <button type="button" onClick={() => calendar.changeMonth(1)} className="btn-icon size-9" aria-label="Tháng sau">
          <ChevronRight size={18} />
        </button>
        <button type="button" onClick={calendar.goToToday} className="btn-outline ml-1 px-3 py-1.5 text-xs">Hôm nay</button>
        <ul className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft" aria-label="Chú thích màu">
          {Object.values(STATE).map((state) => (
            <li key={state.label} className="flex items-center gap-1.5">
              <span className={`size-2.5 rounded-sm ${state.bar}`} />
              {state.label}
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => t.setShowItems(!t.showItems)} aria-pressed={t.showItems} className="btn-outline px-3 py-1.5 text-xs">
          <ListTree size={14} />
          {t.showItems ? "Ẩn công việc" : "Hiện công việc"}
        </button>
      </div>

      {t.loading ? (
        <p className="px-6 py-14 text-center text-sm text-ink-faint">Đang tải lịch...</p>
      ) : t.error ? (
        <p className="px-6 py-14 text-center text-sm text-rose-600">{t.error}</p>
      ) : (
        <div ref={calendar.scrollRef} className="cursor-grab overflow-x-auto focus-visible:outline-brand-500" tabIndex={0} role="region" aria-label="Lịch cột mốc dạng thanh thời gian, giữ chuột kéo ngang để xem thêm">
          <div className="relative" style={{ width: calendar.days.length * calendar.dayWidth }}>
            <div className="grid border-b border-line bg-surface" style={{ gridTemplateColumns: columns }}>
              {calendar.months.map((m) => (
                <div key={m.key} style={{ gridColumn: `${m.from} / span ${m.span}` }} className="border-l border-line px-2 py-1.5 text-xs font-bold text-ink">
                  <span className="sticky left-2">{m.label}</span>
                </div>
              ))}
            </div>
            <div className="grid border-b border-line bg-sunken" style={{ gridTemplateColumns: columns }}>
              {calendar.days.map((day) => (
                <div key={day.date} title={day.label} aria-current={day.isToday ? "date" : undefined} className="px-0.5 py-1.5 text-center text-xs">
                  <span className={`mx-auto block w-fit rounded-md px-1.5 py-0.5 ${day.isToday ? "bg-brand-500 text-white" : day.weekend ? "text-ink-faint" : "text-ink-soft"}`}>
                    <span className="block text-[10px] leading-tight">{day.weekday}</span>
                    <time dateTime={day.date} className="font-semibold">{day.number}</time>
                  </span>
                </div>
              ))}
            </div>
            <div className="relative">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: columns }}>
                {calendar.days.map((day) => (
                  <div key={day.date} className={`flex justify-center border-l border-line ${day.isToday ? "bg-brand-500/10" : day.weekend ? "bg-sunken/60" : ""}`}>
                    {day.isToday && <span className="h-full w-0.5 bg-brand-500" />}
                  </div>
                ))}
              </div>
              <div className="relative grid items-center gap-y-1.5 py-3" style={{ gridTemplateColumns: columns, gridAutoRows: "2rem" }}>
                {t.rows.map((row) => {
                  const { bar } = row;
                  const roundness = `${bar.cutLeft ? "rounded-l-none" : "rounded-l-lg"} ${bar.cutRight ? "rounded-r-none" : "rounded-r-lg"}`;
                  const inline = bar.span >= MIN_INLINE_SPAN;
                  return [
                    <div
                      key={row.key}
                      title={row.tooltip}
                      style={{ gridColumn: `${bar.from} / ${bar.to + 1}`, gridRow: row.index }}
                      className={`relative z-[1] flex h-full min-w-0 items-center gap-1.5 overflow-clip px-2 text-xs text-white shadow-sm ${roundness} ${STATE[row.state].bar} ${row.isMilestone ? "font-bold" : "font-semibold"}`}
                    >
                      {row.isMilestone && row.percent > 0 && (
                        <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-black/25" style={{ width: `${Math.min(100, row.percent)}%` }} />
                      )}
                      {row.isMilestone ? (
                        <>
                          <button type="button" onClick={row.onOpen} className={`${STICKY_LEFT} flex items-center gap-1.5 text-left`} aria-label={`Xem công việc của ${row.name}`}>
                            <Flag size={12} className="shrink-0" />
                            {inline && <span className="truncate">{row.name}</span>}
                          </button>
                          {inline && <span className="sticky right-2 z-[1] ml-auto shrink-0 tabular-nums opacity-90">{row.percent}%</span>}
                        </>
                      ) : (
                        <>
                          {inline && <span className={`${STICKY_LEFT} truncate`}>{row.name}</span>}
                          {row.people.length > 0 && bar.span >= 2 && (
                            <span className="sticky right-2 z-[1] ml-auto shrink-0"><AvatarStack people={row.people} max={2} size="xs" /></span>
                          )}
                        </>
                      )}
                    </div>,
                    !inline && bar.to < calendar.days.length && (
                      <span key={`${row.key}-label`} style={{ gridColumn: `${bar.to + 1} / -1`, gridRow: row.index }} className={`relative z-[1] truncate px-2 text-xs ${row.isMilestone ? "font-bold text-ink" : "text-ink-soft"}`}>
                        {row.name}
                      </span>
                    ),
                  ];
                })}
              </div>
            </div>
          </div>
          {t.rows.length === 0 && (
            <EmptyState icon={<Flag size={22} />} title="Chưa có cột mốc">
              Cột mốc của nhóm trong khoảng thời gian này sẽ hiện ở đây.
            </EmptyState>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-3 text-sm">
        <button type="button" disabled={t.page <= 1} onClick={() => t.setPage(t.page - 1)} className="btn-outline px-2.5 py-1.5" aria-label="Trang trước">
          <ChevronLeft size={16} />
        </button>
        <span className="font-semibold text-ink-soft">
          {t.page} / {lastPage}
        </span>
        <button type="button" disabled={t.page >= lastPage} onClick={() => t.setPage(t.page + 1)} className="btn-outline px-2.5 py-1.5" aria-label="Trang sau">
          <ChevronRight size={16} />
        </button>
      </div>

      <Modal open={t.tasksModal.open} onClose={t.closeTasks} title={`Công việc: ${t.tasksModal.title}`} size="max-w-2xl">
        <input className={`${FIELD} mb-4 w-full`} placeholder="Tìm công việc..." value={t.tasksModal.searchText} onChange={(e) => t.tasksModal.setSearchText(e.target.value)} />
        {t.tasksModal.loading ? (
          <p className="py-8 text-center text-sm text-ink-faint">Đang tải...</p>
        ) : t.tasksModal.tasks.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-faint">Chưa có công việc.</p>
        ) : (
          <ul className="divide-y divide-line dark:divide-line">
            {t.tasksModal.tasks.map((task, i) => (
              <li key={task.id || task.backlogItemId || i} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="truncate font-semibold text-ink">{task.title || task.name}</span>
                <span className="shrink-0 rounded-md bg-sunken px-2 py-0.5 text-xs font-bold uppercase text-ink-soft dark:text-ink-faint">
                  {task.columnName || task.status || "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </section>
  );
}
