import { useId } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, ClipboardList, ListChecks, UserX } from "lucide-react";
import JourneyTrack from "@/features/groups/components/JourneyTrack";
import { DueChip, PriorityBadge } from "@/features/workspace/components/WorkspaceBits";
import { useWorkspaceOverview } from "@/features/workspace/hooks/useWorkspaceOverview";

// Tab Tổng quan của workspace: lộ trình 5 bước (bước hiện tại nổi bật kèm nút đi tới), việc của tôi, số liệu nhanh.
// Logic: useWorkspaceOverview. onAction(tab) chuyển tab ("create" mở hộp tạo công việc).

function Stat({ icon, label, value, tone = "text-ink" }) {
  return (
    <div className="card-raised flex items-center gap-3 p-4">
      <span className="icon-tile h-10 w-10 bg-sunken text-ink-soft">{icon}</span>
      <div>
        <p className={`font-display text-2xl font-bold ${tone}`}>{value}</p>
        <p className="text-xs font-medium text-ink-faint">{label}</p>
      </div>
    </div>
  );
}

export default function OverviewTab({ page, onAction }) {
  const { steps, currentIndex, currentStep, stats, isRoadmapExpanded, toggleRoadmap } = useWorkspaceOverview({ page });
  const roadmapDetailsId = useId();
  const canAct = !page.isReadOnly;

  return (
    <div className="space-y-5">
      {/* Lộ trình */}
      <section className="card-raised px-4 py-4 sm:px-6">
        <div className="flex items-start gap-1 sm:gap-3">
          <JourneyTrack journey={{ steps, currentIndex }} className="min-w-0 flex-1" />
          <button
            type="button"
            onClick={toggleRoadmap}
            aria-expanded={isRoadmapExpanded}
            aria-controls={roadmapDetailsId}
            aria-label={isRoadmapExpanded ? "Thu gọn lộ trình" : "Mở chi tiết lộ trình"}
            title={isRoadmapExpanded ? "Thu gọn lộ trình" : "Mở chi tiết lộ trình"}
            className="btn-icon size-9 shrink-0"
          >
            <ChevronDown size={18} className={isRoadmapExpanded ? "rotate-180" : ""} />
          </button>
        </div>

        <div id={roadmapDetailsId} hidden={!isRoadmapExpanded}>
          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ink">Lộ trình làm đồ án trên workspace</h2>
            <span className="text-sm text-ink-faint">
              Bước {currentIndex + 1}/{steps.length}
            </span>
          </div>

          {/* Bước cần làm bây giờ */}
          <div className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500 font-display text-lg font-bold text-white">
              {currentIndex + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">Việc nên làm bây giờ</p>
              <p className="mt-0.5 font-semibold text-ink">{currentStep.title}</p>
              <p className="mt-1 text-sm leading-6 text-ink-soft">{currentStep.text}</p>
            </div>
            {canAct && (
              <button type="button" onClick={() => onAction(currentStep.action.tab)} className="btn-primary px-4 py-2 text-sm">
                {currentStep.action.label} <ArrowRight size={16} />
              </button>
            )}
          </div>

          {/* Toàn bộ các bước */}
          <ol className="mt-5 divide-y divide-line">
            {steps.map((step, i) => (
              <li key={step.key} className="flex flex-wrap items-center gap-3 py-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    step.done ? "bg-emerald-500 text-white" : i === currentIndex ? "bg-brand-500 text-white" : "border-2 border-line-strong text-ink-faint"
                  }`}
                >
                  {step.done ? <CheckCircle2 size={15} /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-semibold ${i === currentIndex ? "text-ink" : "text-ink-soft"}`}>{step.title}</p>
                  <p className="text-xs text-ink-faint">{step.status}</p>
                </div>
                <button type="button" onClick={() => onAction(step.action.tab === "create" && !canAct ? "board" : step.action.tab)} className="btn-ghost px-3 py-1.5 text-xs">
                  {step.action.label}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Số liệu nhanh */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<ClipboardList size={18} />} label="Công việc trên bảng" value={stats.total} />
        <Stat icon={<CheckCircle2 size={18} />} label="Đã hoàn thành" value={`${stats.percent}%`} tone="text-emerald-700 dark:text-emerald-300" />
        <Stat icon={<AlertTriangle size={18} />} label="Quá hạn" value={stats.overdue} tone={stats.overdue ? "text-rose-600" : "text-ink"} />
        <Stat icon={<UserX size={18} />} label="Chưa có người làm" value={stats.unassigned} tone={stats.unassigned ? "text-amber-700 dark:text-amber-300" : "text-ink"} />
      </div>

      {/* Việc của tôi */}
      <section className="card-raised p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <ListChecks size={18} /> Việc của tôi
          </h2>
          {stats.myTasks.length > 0 && <span className="text-sm text-ink-faint">{stats.myTasks.length} việc chưa xong</span>}
        </div>
        {stats.myTasks.length === 0 ? (
          <p className="mt-3 text-sm text-ink-faint">
            Bạn chưa được giao việc nào đang mở. Mở một công việc trên Bảng và chọn mình làm người thực hiện, hoặc nhờ trưởng nhóm giao việc.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {stats.myTasks.slice(0, 6).map((task) => (
              <li key={task.id}>
                <button type="button" onClick={() => page.board.setSelectedTask(task)} className="flex w-full items-center gap-3 py-2.5 text-left hover:text-brand-700">
                  <PriorityBadge priority={task.priority} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{task.title}</span>
                  <span className="hidden text-xs text-ink-faint sm:inline">{task.columnTitle}</span>
                  <DueChip dueDate={task.dueDate} isDone={false} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
