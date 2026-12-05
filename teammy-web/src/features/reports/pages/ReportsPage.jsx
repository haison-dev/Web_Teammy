import { BarChart3, Download, Users } from "lucide-react";
import { useReports } from "@/features/reports/hooks/useReports";
import { AdminPage, EmptyBlock, Field, Panel, ProgressBar } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import { GUIDES } from "@/shared/constants/guides";

// Báo cáo (admin): chọn chuyên ngành, học kỳ, khoảngày; xem các chỉ số và xuất Excel. Logic: useReports.

const METRIC_TONES = ["blue", "emerald", "amber", "violet", "rose"];

export default function ReportsPage() {
  const p = useReports();
  const max = Math.max(1, ...p.reportMetrics.map((m) => Number(m.count) || 0));

  return (
    <AdminPage guide={GUIDES.reports}
      tone="amber"
      icon={<BarChart3 size={22} />}
      title="Báo cáo"
      description="Số liệu theo chuyên ngành và học kỳ, có thể xuất ra Excel."
      actions={
        <button type="button" onClick={p.exportReport} disabled={p.exporting} className="btn-primary px-4 py-2 text-sm">
          <Download size={16} /> {p.exporting ? "Đang xuất..." : "Xuất Excel"}
        </button>
      }
    >
      <Panel tone="amber" title="Bộ lọc" icon={<BarChart3 size={16} />}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Chuyên ngành">
            <select className={FIELD_CLASS} value={p.filters.majorId ?? ""} onChange={(e) => p.setFilter("majorId", e.target.value || null)}>
              {p.majors.map((m) => (
                <option key={m.majorId || m.id} value={m.majorId || m.id}>
                  {m.majorName || m.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Học kỳ">
            <select className={FIELD_CLASS} value={p.filters.semesterId ?? ""} onChange={(e) => p.setFilter("semesterId", e.target.value || null)}>
              {p.semesters.map((s) => (
                <option key={s.semesterId || s.id} value={s.semesterId || s.id}>
                  {s.season} {s.year}
                  {s.isActive ? " (đang hoạt động)" : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Từ ngày">
            <input type="date" className={FIELD_CLASS} value={p.filters.startDate ?? ""} onChange={(e) => p.setFilter("startDate", e.target.value || null)} />
          </Field>
          <Field label="Đến ngày">
            <input type="date" className={FIELD_CLASS} value={p.filters.endDate ?? ""} onChange={(e) => p.setFilter("endDate", e.target.value || null)} />
          </Field>
        </div>
        {(p.desiredGroupSize.min || p.desiredGroupSize.max) && (
          <p className="mt-4 flex items-center gap-2 text-sm text-ink-soft dark:text-ink-faint">
            <Users size={15} className="text-brand-700" /> Quy mô nhóm theo chính sách học kỳ: {p.desiredGroupSize.min} - {p.desiredGroupSize.max} người
          </p>
        )}
      </Panel>

      <Panel tone="blue" title="Chỉ số" icon={<BarChart3 size={16} />} padded={false}>
        {p.reportMetrics.length === 0 ? (
          <EmptyBlock icon={<BarChart3 size={22} />} title="Chưa có số liệu">
            Chọn chuyên ngành và học kỳ để xem báo cáo.
          </EmptyBlock>
        ) : (
          <ul className="divide-y divide-line dark:divide-line">
            {p.reportMetrics.map((m, i) => (
              <li key={m.metric} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{m.metric}</p>
                  {m.description && <p className="text-sm text-ink-faint dark:text-ink-faint">{m.description}</p>}
                </div>
                <div className="w-48 sm:w-64">
                  <ProgressBar value={((Number(m.count) || 0) / max) * 100} tone={METRIC_TONES[i % METRIC_TONES.length]} />
                </div>
                <span className="w-16 text-right font-display text-2xl font-extrabold text-ink">{m.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </AdminPage>
  );
}
