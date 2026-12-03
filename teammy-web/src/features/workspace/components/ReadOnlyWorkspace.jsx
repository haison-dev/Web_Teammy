import KanbanBoardView from "@/features/workspace/components/KanbanBoardView";
import BacklogTab from "@/features/workspace/components/BacklogTab";
import MilestonesTab from "@/features/workspace/components/MilestonesTab";
import ReportTab from "@/features/workspace/components/ReportTab";
import TaskDetailModal from "@/features/workspace/components/TaskDetailModal";

const TABS = { kanban: "Bảng", backlog: "Backlog", milestones: "Cột mốc", reports: "Báo cáo" };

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
      {tab === "kanban" && <KanbanBoardView page={page} />}
      {tab === "backlog" && <BacklogTab page={page} readOnly />}
      {tab === "milestones" && <MilestonesTab page={page} />}
      {tab === "reports" && <ReportTab page={page} />}
      <TaskDetailModal page={page} readOnly />
    </div>
  );
}
