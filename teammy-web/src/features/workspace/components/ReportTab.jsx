import { AlertTriangle, BarChart3, CheckCircle2, Clock, ListTodo } from "lucide-react";
import { useProjectReport } from "@/features/workspace/hooks/useProjectReport";
import { EmptyState } from "@/features/workspace/components/WorkspaceBits";
import { formatDate } from "@/features/workspace/utils/workspaceUi";

// Báo cáo tiến độ dự án: số liệu tổng, công việc theo cột, tiến độ từng cột mốc, mục quá hạn. Logic: useProjectReport.

function Metric({ icon, label, value, tone }) {
  return (
    <div className={`card-raised p-5 ${tone.top}`}>
      <span className={`icon-tile h-9 w-9 ${tone.tile}`}>{icon}</span>
      <p className="mt-3 font-display text-3xl font-extrabold text-ink">{value}</p>
      <p className="text-sm font-medium text-ink-faint dark:text-ink-faint">{label}</p>
    </div>
  );
}

const TONES = {
  blue: { top: "", tile: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" },
  emerald: { top: "", tile: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  amber: { top: "", tile: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  rose: { top: "", tile: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" },
};

export default function ReportTab({ page }) {
  const r = useProjectReport({ groupId: page.groupId, groupStatus: page.groupStatus, includeClosed: page.includeClosed });

  if (r.loading) return <p className="py-14 text-center text-sm text-ink-faint">Đang tải báo cáo...</p>;
  if (r.error || !r.data) return <EmptyState icon={<BarChart3 size={22} />} title="Chưa có báo cáo">{r.error || "Báo cáo sẽ có khi nhóm bắt đầu làm việc."}</EmptyState>;

  const maxColumn = Math.max(1, ...r.columns.map((c) => c.taskCount ?? c.count ?? 0));

  return (
    <div className="space-y-6">
      {/* Tổng quan */}
      <section className="card-raised p-6">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-lg font-bold text-ink">Tiến độ dự án</h2>
          <span className="font-display text-4xl font-extrabold text-brand-700 dark:text-brand-300">{Math.round(r.metrics.completionPercent)}%</span>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-sunken">
          <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-300" style={{ width: `${Math.min(100, r.metrics.completionPercent)}%` }} />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Metric icon={<CheckCircle2 size={18} />} label="Đã hoàn thành" value={r.metrics.completedItems} tone={TONES.emerald} />
        <Metric icon={<ListTodo size={18} />} label="Còn lại" value={r.metrics.remaining} tone={TONES.blue} />
        <Metric icon={<Clock size={18} />} label="Sắp đến hạn" value={r.metrics.dueSoonItems} tone={TONES.amber} />
        <Metric icon={<AlertTriangle size={18} />} label="Quá hạn" value={r.metrics.overdueItems} tone={TONES.rose} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Công việc theo cột */}
        <section className="card-raised p-6">
          <h2 className="font-display text-lg font-bold text-ink">Công việc theo cột</h2>
          {r.columns.length === 0 ? (
            <p className="mt-4 text-sm text-ink-faint">Chưa có dữ liệu.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {r.columns.map((c) => {
                const count = c.taskCount ?? c.count ?? 0;
                return (
                  <li key={c.columnId || c.name || c.columnName}>
                    <div className="mb-1 flex justify-between text-sm font-semibold text-ink-soft">
                      <span>{c.columnName || c.name}</span>
                      <span>{count}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-sunken">
                      <div className="h-full rounded-full bg-violet-600" style={{ width: `${(count / maxColumn) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Cột mốc */}
        <section className="card-raised p-6">
          <h2 className="font-display text-lg font-bold text-ink">Cột mốc</h2>
          {r.milestones.length === 0 ? (
            <p className="mt-4 text-sm text-ink-faint">Chưa có cột mốc.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {r.milestones.map((m) => {
                const total = (m.items || []).length;
                const done = (m.items || []).filter((i) => ["completed", "done"].includes(String(i.status || "").toLowerCase())).length;
                const percent = total ? (done / total) * 100 : 0;
                return (
                  <li key={m.milestoneId || m.name}>
                    <div className="mb-1 flex justify-between text-sm font-semibold text-ink-soft">
                      <span className="truncate">{m.name}</span>
                      <span>
                        {done}/{total}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-sunken">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${percent}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Quá hạn */}
      {r.overdueItems.length > 0 && (
        <section className="card-raised p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-rose-700 dark:text-rose-300">
            <AlertTriangle size={18} /> Mục quá hạn ({r.overdueItems.length})
          </h2>
          <ul className="mt-3 divide-y divide-line dark:divide-line">
            {r.overdueItems.map((item, i) => (
              <li key={item.id || item.backlogItemId || i} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">{item.title}</span>
                  {item.milestoneName && <span className="text-xs text-ink-faint">{item.milestoneName}</span>}
                </span>
                <span className="shrink-0 rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">{formatDate(item.dueDate)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
