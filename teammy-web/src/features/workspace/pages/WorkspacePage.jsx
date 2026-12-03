import { useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, CalendarRange, ChevronRight, Compass, Flag, History, KanbanSquare, Layers, Lightbulb, ListChecks, Lock, Plus, Search, Trophy, X } from "lucide-react";
import { GuideButton, GuidePanel } from "@/shared/components/ui/Guide";
import { useGuide } from "@/shared/hooks/useGuide";
import { GUIDES } from "@/shared/constants/guides";
import { WORKSPACE_TABS, useWorkspacePage } from "@/features/workspace/hooks/useWorkspacePage";
import OverviewTab from "@/features/workspace/components/OverviewTab";
import KanbanBoardView from "@/features/workspace/components/KanbanBoardView";
import TaskListView from "@/features/workspace/components/TaskListView";
import BacklogTab from "@/features/workspace/components/BacklogTab";
import TimelineTab from "@/features/workspace/components/TimelineTab";
import MilestonesTab from "@/features/workspace/components/MilestonesTab";
import ReportTab from "@/features/workspace/components/ReportTab";
import ActivityTab from "@/features/workspace/components/ActivityTab";
import MemberPerformancePanel from "@/features/workspace/components/MemberPerformancePanel";
import TaskDetailModal from "@/features/workspace/components/TaskDetailModal";
import CreateTaskModal from "@/features/workspace/components/CreateTaskModal";
import { AvatarStack } from "@/features/workspace/components/WorkspaceBits";

// Không gian làm việc của nhóm (/my-group/:id/workspace): đầu trang (đường dẫn, thành viên, HDSD, nút Tạo),
// thanh tab xếp theo thứ tự làm việc (Tổng quan → Lên kế hoạch → Thực hiện → Theo dõi), thanh lọc, rồi nội dung từng tab.
// Lần đầu vào mở tab Tổng quan (lộ trình theo bước). Logic nằm trong useWorkspacePage và các hook của từng tab.

// Tab xếp theo thứ tự làm việc; mỗi nhóm có nhãn nhỏ phía trên.
const TAB_GROUPS = [
  { label: "Bắt đầu", tabs: [{ key: "overview", label: "Tổng quan", icon: Compass, tone: "blue" }] },
  {
    label: "1 · Lên kế hoạch",
    tabs: [
      { key: "backlog", label: "Backlog", icon: Layers, tone: "violet" },
      { key: "milestones", label: "Cột mốc", icon: Flag, tone: "violet" },
    ],
  },
  {
    label: "2 · Thực hiện",
    tabs: [
      { key: "board", label: "Bảng", icon: KanbanSquare, tone: "blue" },
      { key: "list", label: "Danh sách", icon: ListChecks, tone: "blue" },
    ],
  },
  {
    label: "3 · Theo dõi",
    tabs: [
      { key: "timeline", label: "Dòng thời gian", icon: CalendarRange, tone: "emerald" },
      { key: "report", label: "Báo cáo", icon: BarChart3, tone: "emerald" },
      { key: "performance", label: "Đánh giá", icon: Trophy, tone: "emerald" },
      { key: "activity", label: "Hoạt động", icon: History, tone: "emerald" },
    ],
  },
];

// HDSD: phần chung của workspace + phần của tab đang mở, gộp vào một nút.
const TAB_GUIDES = {
  backlog: GUIDES.workspaceBacklog,
  milestones: GUIDES.workspaceMilestones,
  board: GUIDES.workspaceBoard,
  list: GUIDES.workspaceBoard,
  timeline: GUIDES.workspaceTracking,
  report: GUIDES.workspaceTracking,
  performance: GUIDES.memberPerformance,
  activity: GUIDES.workspaceTracking,
};

// Một dòng gợi ý ngắn dưới thanh tab cho biết tab này dùng để làm gì.
const TAB_HINTS = {
  backlog: "Ghi mọi việc của đồ án ở đây, rồi bấm \"Đưa vào bảng\" cho việc sắp làm.",
  milestones: "Chia đồ án thành giai đoạn có hạn chót; gán hạng mục backlog vào từng cột mốc.",
  board: "Kéo thẻ sang cột kế tiếp khi bắt đầu hoặc làm xong. Bấm vào thẻ để giao người và đặt hạn.",
  list: "Cùng dữ liệu với Bảng, xem dạng danh sách để rà nhanh hạn và người thực hiện.",
  timeline: "Các cột mốc theo thời gian và tiến độ của từng giai đoạn.",
  report: "Tổng hợp công việc và điểm đóng góp của từng thành viên.",
  performance: "Điểm của từng thành viên theo việc được giao, độ phức tạp và tiến độ; bấm vào một người để xem chi tiết.",
  activity: "Nhật ký ai làm gì, khi nào, cập nhật theo thời gian thực.",
};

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

  const guide = useGuide();
  const current = WORKSPACE_TABS.includes(page.activeTab) ? page.activeTab : "overview";
  const select = (key) => {
    // "create" (từ Tổng quan): mở hộp tạo công việc trên Bảng.
    if (key === "create") {
      select("board");
      if (page.canEditWork) setCreateOpen(true);
      return;
    }
    page.setActiveTab(key);
    if (key === "board") page.switchView("kanban");
    if (key === "list") page.switchView("list");
  };
  const boardHasTasks = Object.values(board.columns || {}).some((list) => list?.length);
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
        <div className="flex items-center gap-3">
          <AvatarStack people={board.groupMembers || []} max={5} size="h-8 w-8" />
          <GuideButton guide={guide} />
          {page.canEditWork && (
            <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary px-4 py-2 text-sm">
              <Plus size={16} /> Tạo
            </button>
          )}
        </div>
      </header>

      <GuidePanel guide={guide} content={[GUIDES.workspace, TAB_GUIDES[current]]} />

      {page.isReadOnly && (
        <p className="flex items-center gap-2 rounded-xl border border-line-strong bg-sunken px-4 py-3 text-sm font-medium text-ink-soft">
          <Lock size={16} /> Nhóm đã đóng, không gian làm việc chỉ để xem.
        </p>
      )}

      {/* Tab */}
      <nav className="-mx-1 flex items-end gap-1 overflow-x-auto overflow-y-hidden border-b border-line px-1" aria-label="Các phần của workspace">
        {TAB_GROUPS.map((group, gi) => (
          <div key={group.label} className={`flex shrink-0 flex-col ${gi > 0 ? "border-l border-line pl-2" : ""}`}>
            <span className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-ink-faint">{group.label}</span>
            <div className="flex gap-1">
              {group.tabs.map(({ key, label, icon, tone }) => {
                const Icon = icon;
                const active = current === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => select(key)}
                    aria-current={active ? "page" : undefined}
                    className={`-mb-px flex items-center gap-2 whitespace-nowrap rounded-t-lg border-b-[3px] px-3.5 py-2 text-[15px] font-semibold transition-colors ${
                      active ? TAB_ACTIVE[tone] : "border border-transparent text-ink-faint hover:text-ink"
                    }`}
                  >
                    <Icon size={17} /> {label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {TAB_HINTS[current] && (
        <p className="flex items-start gap-2 text-sm text-ink-soft">
          <Lightbulb size={16} className="mt-0.5 shrink-0 text-brand-600 dark:text-brand-300" />
          {TAB_HINTS[current]}
        </p>
      )}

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
      {current === "overview" && <OverviewTab page={page} onAction={select} />}
      {current === "board" && !board.loading && !boardHasTasks && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-brand-300 bg-brand-50 px-4 py-3 text-sm text-ink-soft dark:border-brand-500/40 dark:bg-brand-500/10">
          <span className="min-w-0 flex-1">
            Bảng chưa có công việc. Cách nhanh nhất: liệt kê việc trong <b>Backlog</b> rồi bấm <b>Đưa vào bảng</b>, hoặc tạo công việc ngay.
          </span>
          <button type="button" onClick={() => select("backlog")} className="btn-ghost px-3 py-1.5 text-sm">
            Mở Backlog
          </button>
          {page.canEditWork && (
            <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary px-3 py-1.5 text-sm">
              <Plus size={15} /> Tạo công việc
            </button>
          )}
        </div>
      )}
      {current === "board" && <KanbanBoardView page={page} />}
      {current === "list" && <TaskListView page={page} />}
      {current === "backlog" && <BacklogTab page={page} readOnly={page.isReadOnly} />}
      {current === "milestones" && <MilestonesTab page={page} />}
      {current === "timeline" && <TimelineTab page={page} />}
      {current === "report" && <ReportTab page={page} />}
      {current === "performance" && <MemberPerformancePanel groupId={page.groupId} />}
      {current === "activity" && <ActivityTab page={page} />}

      <TaskDetailModal page={page} readOnly={page.isReadOnly} />
      <CreateTaskModal open={createOpen} onClose={() => setCreateOpen(false)} page={page} />
    </div>
  );
}
