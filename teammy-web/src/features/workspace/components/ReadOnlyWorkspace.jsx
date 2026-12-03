import KanbanBoardView from "@/features/workspace/components/KanbanBoardView";
import BacklogTab from "@/features/workspace/components/BacklogTab";
import MilestonesTab from "@/features/workspace/components/MilestonesTab";
import ReportTab from "@/features/workspace/components/ReportTab";
import { isDoneColumn } from "@/features/workspace/hooks/useWorkspaceOverview";
import TaskDetailModal from "@/features/workspace/components/TaskDetailModal";

const TABS = { overview: "Tổng quan", kanban: "Bảng", backlog: "Backlog", milestones: "Cột mốc", reports: "Báo cáo" };

function WorkspaceReadSummary({ page }) {
  const tasks = Object.entries(page.board.columns ?? {}).flatMap(([columnId, items]) =>
    items.map((task) => ({ ...task, done: isDoneColumn(page.board.columnMeta?.[columnId]) })));
  const closed = tasks.filter((task) => task.done).length;
  const overdue = tasks.filter((task) => !task.done && task.dueDate && Date.parse(task.dueDate) < Date.now()).length;
  const stats = [["Công việc", tasks.length], ["Đã hoàn thành", closed], ["Quá hạn", overdue]];
  return <dl className="grid gap-3 sm:grid-cols-3">{stats.map(([label, value]) => (
    <div className="card-raised p-4" key={label}>
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="font-display text-2xl font-bold">{page.board.loading ? "…" : value}</dd>
    </div>
  ))}</dl>;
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
