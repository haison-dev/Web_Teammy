import { CalendarRange, ChevronLeft, ChevronRight, Flag, Search } from "lucide-react";
import Modal from "@/shared/components/Modal";
import { useTimeline } from "@/features/workspace/hooks/useTimeline";
import { getMilestoneDisplayStatus, getMilestoneOverdueInfo, getMilestoneProgress } from "@/features/workspace/hooks/useMilestones";
import { EmptyState } from "@/features/workspace/components/WorkspaceBits";
import { formatDate } from "@/features/workspace/utils/workspaceUi";

// Dòng thời gian các cột mốc (như Jira Timeline): trục dọc, mỗi cột mốc có tiến độ và danh sách công việc. Logic: useTimeline.

const STATUS = {
  completed: { label: "Hoàn thành", dot: "bg-emerald-600", chip: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  in_progress: { label: "Đang thực hiện", dot: "bg-brand-500", chip: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" },
  planned: { label: "Dự kiến", dot: "bg-ink-faint", chip: "bg-sunken text-ink-soft" },
};

const FIELD = "rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink-soft outline-none focus:border-brand-400";

export default function TimelineTab({ page }) {
  const t = useTimeline({ groupId: page.groupId });
  const lastPage = Math.max(1, Math.ceil(t.total / t.pageSize));

  return (
    <section className="card-raised overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <span className="icon-tile h-9 w-9 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          <CalendarRange size={18} />
        </span>
        <h2 className="mr-auto font-display text-lg font-bold text-ink">Dòng thời gian</h2>
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input className={`${FIELD} pl-9`} placeholder="Tìm cột mốc..." value={t.searchText} onChange={(e) => t.setSearchText(e.target.value)} />
        </div>
        <input type="date" className={FIELD} value={t.filterFrom || ""} onChange={(e) => t.setFilterFrom(e.target.value || null)} aria-label="Từ ngày" />
        <input type="date" className={FIELD} value={t.filterTo || ""} onChange={(e) => t.setFilterTo(e.target.value || null)} aria-label="Đến ngày" />
        <select className={FIELD} value={t.sortOrder} onChange={(e) => t.setSortOrder(e.target.value)}>
          <option value="newest">Mới nhất trước</option>
          <option value="oldest">Cũ nhất trước</option>
        </select>
      </div>

      {t.loading ? (
        <p className="px-6 py-14 text-center text-sm text-ink-faint">Đang tải dòng thời gian...</p>
      ) : t.error ? (
        <p className="px-6 py-14 text-center text-sm text-rose-600">{t.error}</p>
      ) : t.milestones.length === 0 ? (
        <EmptyState icon={<Flag size={22} />} title="Chưa có cột mốc">
          Cột mốc của nhóm trong khoảng thời gian này sẽ hiện ở đây.
        </EmptyState>
      ) : (
        <ol className="relative px-6 py-6">
          <span className="absolute bottom-6 left-[2.15rem] top-6 w-0.5 bg-sunken" aria-hidden="true" />
          {t.milestones.map((m) => {
            const status = STATUS[getMilestoneDisplayStatus(m)] || STATUS.planned;
            const progress = getMilestoneProgress(m);
            const overdue = getMilestoneOverdueInfo(m);
            return (
              <li key={m.milestoneId || m.id} className="relative flex gap-5 pb-6 last:pb-0">
                <span className={`relative z-10 mt-1.5 h-4 w-4 shrink-0 rounded-full ring-4 ring-surface ${overdue.isOverdue ? "bg-rose-600" : status.dot}`} />
                <div className="min-w-0 flex-1 rounded-2xl border border-line p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-ink">{m.name || m.title}</h3>
                    <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${status.chip}`}>{status.label}</span>
                    {overdue.isOverdue && <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">Quá hạn {overdue.overdueDays} ngày</span>}
                    <span className="ml-auto text-sm font-semibold text-ink-faint">{formatDate(m.targetDate || m.target_date)}</span>
                  </div>
                  {m.description && <p className="mt-1.5 text-sm leading-6 text-ink-soft dark:text-ink-faint">{m.description}</p>}
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-sunken">
                      <div className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400" style={{ width: `${Math.min(100, progress.percent)}%` }} />
                    </div>
                    <span className="text-xs font-bold text-ink-soft dark:text-ink-faint">
                      {progress.done}/{progress.total} · {Math.round(progress.percent)}%
                    </span>
                    <button type="button" onClick={() => t.openTasks(m)} className="btn-outline px-3 py-1 text-xs">
                      Xem công việc
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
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
