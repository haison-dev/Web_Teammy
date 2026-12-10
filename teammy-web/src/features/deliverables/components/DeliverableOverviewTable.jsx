import Badge from "@/shared/components/ui/Badge";
import { isPastDue } from "@/features/deliverables/utils/deliverableUtils";

const Cell = ({ status, requirement }) => {
  if (status) return <Badge tone={status.isLate ? "amber" : "green"}>v{status.latestVersion}{status.isLate ? " · trễ" : ""}</Badge>;
  return isPastDue(requirement.dueUtc) ? <Badge tone="rose">Quá hạn</Badge> : <Badge>Chưa nộp</Badge>;
};

// Bảng nhóm × yêu cầu nộp của học kỳ. rows, requirements: từ useDeliverableOverview.
export default function DeliverableOverviewTable({ rows, requirements }) {
  if (requirements.length === 0) return <p className="card-raised p-5 text-sm text-ink-soft">Học kỳ chưa có yêu cầu nộp nào. Thêm yêu cầu ở từng mốc trong tab Lịch.</p>;
  if (rows.length === 0) return <p className="card-raised p-5 text-sm text-ink-soft">Học kỳ chưa có nhóm nào.</p>;
  return (
    <div className="card-raised overflow-x-auto">
      <table className="w-full min-w-max text-left text-sm">
        <thead className="border-b border-line text-xs text-ink-soft">
          <tr>
            <th className="sticky left-0 bg-surface px-4 py-3 font-semibold">Nhóm</th>
            {requirements.map((r) => (
              <th key={r.requirementId} className="px-4 py-3 font-semibold">
                {r.name}<span className="block font-normal text-ink-faint">{r.milestoneName}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.groupId}>
              <td className="sticky left-0 bg-surface px-4 py-2.5 font-semibold text-ink">{row.groupName}</td>
              {requirements.map((r) => (
                <td key={r.requirementId} className="px-4 py-2.5"><Cell status={row.statuses.get(r.requirementId)} requirement={r} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
