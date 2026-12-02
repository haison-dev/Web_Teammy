import { ChevronLeft, ChevronRight, ListChecks } from "lucide-react";
import { AvatarStack, DueChip, EmptyState, PriorityBadge } from "@/features/workspace/components/WorkspaceBits";
import { columnTone, taskKey } from "@/features/workspace/utils/workspaceUi";
import { formatStatusLabel } from "@/features/workspace/utils/taskListUtils";

// Danh sách công việc dạng bảng (như Jira "List"): lọc theo trạng thái, ưu tiên, phân trang. Logic: useTaskListView.

const SELECT = "rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink-soft outline-none focus:border-brand-400";

export default function TaskListView({ page }) {
  const { listView, board } = page;
  const lastPage = Math.max(1, Math.ceil(listView.total / listView.pageSize));

  return (
    <section className="card-raised overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <select className={SELECT} value={listView.filterStatus} onChange={(e) => listView.setFilterStatus(e.target.value)} aria-label="Lọc theo trạng thái">
          <option value="All">Tất cả trạng thái</option>
          {listView.statusOptions.map((s) => (
            <option key={s} value={s}>
              {formatStatusLabel(s)}
            </option>
          ))}
        </select>
        <select className={SELECT} value={listView.filterPriority} onChange={(e) => listView.setFilterPriority(e.target.value)} aria-label="Lọc theo độ ưu tiên">
          <option value="All">Mọi độ ưu tiên</option>
          {listView.priorityOptions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <span className="ml-auto text-sm text-ink-faint dark:text-ink-faint">{listView.total} công việc</span>
      </div>

      {listView.loading ? (
        <p className="px-6 py-14 text-center text-sm text-ink-faint">Đang tải công việc...</p>
      ) : listView.error ? (
        <p className="px-6 py-14 text-center text-sm text-rose-600">{listView.error}</p>
      ) : listView.tasks.length === 0 ? (
        <EmptyState icon={<ListChecks size={22} />} title="Không có công việc phù hợp">
          Thử bỏ bớt bộ lọc hoặc tạo công việc mới.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-sunken text-xs font-extrabold uppercase tracking-wider text-ink-faint dark:text-ink-faint">
              <tr>
                <th className="px-4 py-3">Công việc</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Ưu tiên</th>
                <th className="px-4 py-3">Người thực hiện</th>
                <th className="px-4 py-3">Hạn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line dark:divide-line">
              {listView.tasks.map((task) => {
                const meta = board.columnMeta?.[task.columnId];
                const index = Object.keys(board.columnMeta || {}).indexOf(task.columnId);
                const tone = columnTone(Math.max(index, 0), meta?.isDone);
                return (
                  <tr key={task.id} onClick={() => listView.openTask(task)} className="cursor-pointer hover:bg-brand-50">
                    <td className="px-4 py-3">
                      <span className="mr-2 text-[11px] font-bold tracking-wide text-ink-faint">{taskKey(task.id)}</span>
                      <span className={`font-semibold ${meta?.isDone ? "text-ink-faint line-through" : "text-ink"}`}>{task.title}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase ${tone.chip}`}>{meta?.title || formatStatusLabel(task.status)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={task.priority} showLabel />
                    </td>
                    <td className="px-4 py-3">
                      {task.assignees.length ? <AvatarStack people={task.assignees} /> : <span className="text-ink-faint">Chưa gán</span>}
                    </td>
                    <td className="px-4 py-3">
                      <DueChip dueDate={task.dueDate} isDone={meta?.isDone} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
        <label className="flex items-center gap-2 text-ink-faint dark:text-ink-faint">
          Mỗi trang
          <select className={SELECT} value={listView.pageSize} onChange={(e) => listView.setPageSize(Number(e.target.value))}>
            {[10, 20, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <button type="button" disabled={listView.page <= 1} onClick={() => listView.setPage(listView.page - 1)} className="btn-outline px-2.5 py-1.5" aria-label="Trang trước">
            <ChevronLeft size={16} />
          </button>
          <span className="font-semibold text-ink-soft">
            {listView.page} / {lastPage}
          </span>
          <button type="button" disabled={listView.page >= lastPage} onClick={() => listView.setPage(listView.page + 1)} className="btn-outline px-2.5 py-1.5" aria-label="Trang sau">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
