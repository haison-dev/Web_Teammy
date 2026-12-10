import { Pencil, Plus, Trash2 } from "lucide-react";
import Badge from "@/shared/components/ui/Badge";
import { REQUIREMENT_KINDS, formatDue } from "@/features/deliverables/utils/deliverableUtils";

// Phần "Yêu cầu nộp" của một mốc trong trang Lịch đồ án. p: kết quả của useDeliverableOverview.
export default function RequirementSection({ milestone, p }) {
  const list = p.requirementsOf(milestone.milestoneId);
  return (
    <div className="space-y-2 border-t border-line pt-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-[15px] font-bold text-ink">Yêu cầu nộp <span className="text-sm font-normal text-ink-faint">· {list.length}</span></h3>
        {p.canEdit && <button type="button" className="btn-outline px-3 py-1.5 text-sm" onClick={() => p.openRequirement(milestone, null, list.length + 1)}><Plus size={14} /> Thêm yêu cầu</button>}
      </div>
      {p.loading && <p className="text-sm text-ink-soft" role="status">Đang tải yêu cầu nộp…</p>}
      {p.error && <p className="text-sm text-rose-700 dark:text-rose-300" role="alert">{p.error}</p>}
      {!p.loading && !p.error && list.length === 0 && <p className="text-sm text-ink-soft">Mốc này chưa có yêu cầu nộp nào.</p>}
      <ul className="space-y-2">
        {list.map((r) => (
          <li key={r.requirementId} className="flex flex-wrap items-center gap-2 rounded-xl bg-sunken px-3 py-2">
            <span className="text-sm font-semibold text-ink">{r.name}</span>
            <Badge>{REQUIREMENT_KINDS[r.kind].label}</Badge>
            <span className="text-xs text-ink-faint">Hạn {formatDue(r.dueUtc)} · {r.submissionCount} bài nộp{r.allowResubmit ? "" : " · không nộp lại"}</span>
            {p.canEdit && (
              <span className="ml-auto flex gap-1">
                <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => p.openRequirement(milestone, r)}><Pencil size={13} /> Sửa</button>
                <button type="button" className="btn-ghost px-2 py-1 text-xs text-rose-600 dark:text-rose-400" onClick={() => p.removeRequirement(r)}><Trash2 size={13} /> Xóa</button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
