import { useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, CalendarRange, ChevronRight, Flag, KanbanSquare, Layers, ListChecks, Lock, Plus, Search, X } from "lucide-react";
import { useWorkspacePage } from "@/features/workspace/hooks/useWorkspacePage";
import KanbanBoardView from "@/features/workspace/components/KanbanBoardView";
import TaskListView from "@/features/workspace/components/TaskListView";
import BacklogTab from "@/features/workspace/components/BacklogTab";
import TimelineTab from "@/features/workspace/components/TimelineTab";
import MilestonesTab from "@/features/workspace/components/MilestonesTab";
import ReportTab from "@/features/workspace/components/ReportTab";
import TaskDetailModal from "@/features/workspace/components/TaskDetailModal";
import CreateTaskModal from "@/features/workspace/components/CreateTaskModal";
import { AvatarStack } from "@/features/workspace/components/WorkspaceBits";

// Không gian làm việcủa nhóm (/my-group/:id/workspace), bố cục kiểu Jira:
// đầu trang (đường dẫn, thành viên, nút Tạo), thanh tab, thanh lọc, rồi nội dung từng tab.
// Toàn bộ logic nằm trong useWorkspacePage và các hook của từng tab.

const TABS = [
  { key: "board", label: "Bảng", icon: KanbanSquare, tone: "blue" },
  { key: "list", label: "Danh sách", icon: ListChecks, tone: "blue" },
  { key: "backlog", label: "Backlog", icon: Layers, tone: "violet" },
  { key: "milestones", label: "Cột mốc", icon: Flag, tone: "emerald" },
  { key: "timeline", label: "Dòng thời gian", icon: CalendarRange, tone: "emerald" },
  { key: "report", label: "Báo cáo", icon: BarChart3, tone: "amber" },
];

const TAB_ACTIVE = {
  blue: "border border-brand-400 text-brand-700 dark:border-brand-400 dark:text-brand-300",
  violet: "border border-violet-700 text-violet-900 dark:border-violet-400 dark:text-violet-300",
  emerald: "border border-emerald-700 text-emerald-900 dark:border-emerald-400 dark:text-emerald-300",
  amber: "border border-amber-600 text-amber-800 dark:border-amber-400 dark:text-amber-300",
};

const FIELD = "rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink-soft outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200";

export default function WorkspacePage() {
  const page = useWorkspacePage();
  const { board } = page;
  const [createOpen, setCreateOpen] = useState(false);

  const current = ["backlog", "milestones", "timeline", "report"].includes(page.activeTab) ? page.activeTab : page.boardView === "list" ? "list" : "board";
  const select = (key) => {
    page.setActiveTab(key);
    if (key === "board") page.switchView("kanban");
    if (key === "list") page.switchView("list");
  };
  const filtering = board.search || board.filterPriority !== "All" || board.filterStatus !== "All";
  const showFilters = current === "board" || current === "list";

  return (
    <div className="space-y-5">
      {/* Đầu trang */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 text-sm font-medium text-ink-faint dark:text-ink-faint" aria-label="Đường dẫn">
            <Link to="/my-group" className="hover:text-brand-700 hover:underline dark:hover:text-brand-600">
              Nhóm của tôi
            </Link>
            <ChevronRight size={14} />
            <Link to={page.groupPath} className="hover:text-brand-700 hover:underline dark:hover:text-brand-600">
              Nhóm
            </Link>
            <ChevronRight size={14} />
            <span className="text-ink-soft">Không gian làm việc</span>
          </nav>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink">{page.group?.title || "Không gian làm việc"}</h1>
        </div>
        <div className="flex items-center gap-4">
          <AvatarStack people={board.groupMembers || []} max={5} size="h-8 w-8" />
          {page.canEditWork && (
            <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary px-4 py-2 text-sm">
              <Plus size={16} /> Tạo
            </button>
          )}
        </div>
      </header>

      {page.isReadOnly && (
        <p className="flex items-center gap-2 rounded-xl border border-line-strong bg-sunken px-4 py-3 text-sm font-medium text-ink-soft">
          <Lock size={16} /> Nhóm đã đóng, không gian làm việc chỉ để xem.
        </p>
      )}

      {/* Tab */}
      <nav className="-mx-1 flex gap-1 overflow-x-auto border-b border-line px-1" aria-label="Các chế độ xem">
        {TABS.map(({ key, label, icon, tone }) => {
          const Icon = icon;
          const active = current === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => select(key)}
              aria-current={active ? "page" : undefined}
              className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-[3px] px-4 py-2.5 text-[15px] font-semibold transition-colors ${
                active ? TAB_ACTIVE[tone] : "border border-transparent text-ink-faint hover:text-ink dark:text-ink-faint"
              }`}
            >
              <Icon size={17} /> {label}
            </button>
          );
        })}
      </nav>

      {/* Thanh lọc (bảng và danh sách) */}
      {showFilters && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-700 dark:text-brand-300" />
            <input className={`${FIELD} w-64 pl-9`} placeholder="Tìm công việc..." value={board.search} onChange={(e) => board.setSearch(e.target.value)} />
          </div>
          <select className={FIELD} value={board.filterPriority} onChange={(e) => board.setFilterPriority(e.target.value)} aria-label="Độ ưu tiên">
            <option value="All">Mọi độ ưu tiên</option>
            <option value="high">Cao</option>
            <option value="medium">Trung bình</option>
            <option value="low">Thấp</option>
          </select>
          {filtering && (
            <button type="button" onClick={page.resetFilters} className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
              <X size={14} /> Xóa bộ lọc
            </button>
          )}
        </div>
      )}

      {/* Nội dung */}
      {current === "board" && <KanbanBoardView page={page} />}
      {current === "list" && <TaskListView page={page} />}
      {current === "backlog" && <BacklogTab page={page} readOnly={page.isReadOnly} />}
      {current === "milestones" && <MilestonesTab page={page} />}
      {current === "timeline" && <TimelineTab page={page} />}
      {current === "report" && <ReportTab page={page} />}

      <TaskDetailModal page={page} readOnly={page.isReadOnly} />
      <CreateTaskModal open={createOpen} onClose={() => setCreateOpen(false)} page={page} />
    </div>
  );
}
