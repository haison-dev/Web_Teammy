import KanbanBoardView from "@/features/workspace/components/KanbanBoardView";
import BacklogTab from "@/features/workspace/components/BacklogTab";
import MilestonesTab from "@/features/workspace/components/MilestonesTab";
import ReportTab from "@/features/workspace/components/ReportTab";
import { useWorkspaceReadSummary } from "@/features/workspace/hooks/useWorkspaceOverview";
import TaskDetailModal from "@/features/workspace/components/TaskDetailModal";

const TABS = { overview: "Tổng quan", kanban: "Bảng", backlog: "Backlog", milestones: "Cột mốc", reports: "Báo cáo" };

function WorkspaceReadSummary({ page }) {
  const { board } = page;
  const { total, done, progress, overdue, nextTasks } = useWorkspaceReadSummary(board);
  const stats = [["Công việc", total], ["Đã hoàn thành", done], ["Quá hạn", overdue]];
  if (board.loading) return <p role="status" className="text-sm text-ink-soft">Đang tải bảng công việc…</p>;
  if (board.error) return <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{board.error}</p>;

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        {stats.map(([label, value]) => (
          <div className="card-raised flex flex-col gap-1 p-3 sm:p-4" key={label}>
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="mt-auto font-display text-2xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      {total === 0 ? (
        <p className="text-sm text-ink-soft">Bảng chưa có công việc.</p>
      ) : (
        <section className="card-raised space-y-3 p-4" aria-label="Tiến độ công việc">
          <div className="flex items-center justify-between gap-3 text-sm font-semibold">
            <span>Tiến độ công việc</span>
            <span>{progress}%</span>
          </div>
          <progress aria-label="Tiến độ công việc" value={progress} max={100}
            className="block h-2 w-full appearance-none overflow-hidden rounded-full bg-sunken [&::-moz-progress-bar]:bg-emerald-600 [&::-webkit-progress-bar]:bg-sunken [&::-webkit-progress-value]:bg-emerald-600" />
          <h3 className="text-sm font-semibold">Công việc cần theo dõi</h3>
          {nextTasks.length === 0 ? (
            <p className="text-sm text-ink-soft">Không có công việc chưa hoàn thành có hạn chót.</p>
          ) : (
            <ul className="divide-y divide-line">
              {nextTasks.map(({ task, dueLabel, overdue: isOverdue }) => (
                <li key={task.id} className="flex flex-wrap items-center justify-between gap-x-4 py-2 text-sm">
                  <button type="button" className="text-left font-medium text-brand-700 hover:underline dark:text-brand-300"
                    onClick={() => board.setSelectedTask(task)}>
                    {task.title}
                  </button>
                  <span className={isOverdue ? "text-rose-700 dark:text-rose-300" : "text-ink-soft"}>
                    {isOverdue ? "Quá hạn · " : "Hạn · "}{dueLabel}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

export default function ReadOnlyWorkspace({ groupId, group, board, tab, onTabChange, includeClosed = false }) {
  const page = {
    groupId,
    group,
    groupStatus: group?.status,
    board,
    includeClosed,
    isReadOnly: true,
    isLeader: false,
    canManageStructure: false,
    canEditWork: false,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Không gian làm việc">
        {Object.entries(TABS).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => onTabChange(key)}
            className={tab === key ? "btn-soft" : "btn-outline"}>
            {label}
          </button>
        ))}
      </div>
      {tab === "overview" && <WorkspaceReadSummary page={page} />}
      {tab === "kanban" && <KanbanBoardView page={page} />}
      {tab === "backlog" && <BacklogTab page={page} readOnly />}
      {tab === "milestones" && <MilestonesTab page={page} />}
      {tab === "reports" && <ReportTab page={page} />}
      <TaskDetailModal page={page} readOnly />
    </div>
  );
}
