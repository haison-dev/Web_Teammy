import { AlertTriangle, ChevronDown, Crown, MessageSquare, RefreshCw, Trophy } from "lucide-react";
import Avatar from "@/shared/components/Avatar";
import Badge from "@/shared/components/ui/Badge";
import Guide from "@/shared/components/ui/Guide";
import { GUIDES } from "@/shared/constants/guides";
import { PERFORMANCE_LEVELS, PERFORMANCE_RANGES, useMemberPerformance } from "@/features/workspace/hooks/useMemberPerformance";
import { formatDate } from "@/features/workspace/utils/workspaceUi";

// Đánh giá hiệu suất thành viên: điểm 0–100 và các chỉ số theo công việc trong workspace. Logic: useMemberPerformance.
// Dùng ở tab Đánh giá của workspace (sinh viên) và tab Đánh giá ở trang nhóm của mentor.

const FIELD = "rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-sm text-ink-soft outline-none focus:border-brand-400";

const TIMELINESS = {
  on_time: { label: "Đúng hạn", tone: "green" },
  late: { label: "Trễ hạn", tone: "amber" },
  overdue: { label: "Quá hạn", tone: "rose" },
  no_due: { label: "Không có hạn", tone: "neutral" },
  pending: { label: "Đang làm", tone: "blue" },
};
const PRIORITY = { high: "Cao", medium: "Trung bình", low: "Thấp" };

const scoreColor = (score) =>
  score == null ? "text-ink-faint" : score >= 85 ? "text-emerald-600" : score >= 70 ? "text-sky-600" : score >= 50 ? "text-amber-600" : "text-rose-600";

function Meter({ label, value, hint, tone = "bg-brand-500" }) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold text-ink-soft">{label}</span>
        <span className="font-bold text-ink">{value == null ? "—" : `${value}%`}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sunken">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, value ?? 0)}%` }} />
      </div>
      {hint && <p className="mt-1 truncate text-[11px] text-ink-faint">{hint}</p>}
    </div>
  );
}

function TeamSummary({ team }) {
  if (!team) return null;
  const items = [
    { label: "Công việc", value: `${team.completedCount}/${team.taskCount}`, hint: "đã xong / tổng" },
    { label: "Điểm phức tạp", value: `${team.deliveredPoints}/${team.workloadPoints}`, hint: "đã xong / tổng" },
    { label: "Hoàn thành", value: `${team.completionPercent}%`, hint: "theo điểm phức tạp" },
    { label: "Đúng hạn", value: team.onTimePercent == null ? "—" : `${team.onTimePercent}%`, hint: "trên việc có hạn" },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="rounded-2xl bg-sunken px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">{item.label}</p>
          <p className="mt-1 font-display text-xl font-bold text-ink">{item.value}</p>
          <p className="text-[11px] text-ink-faint">{item.hint}</p>
        </div>
      ))}
    </div>
  );
}

function TaskTable({ tasks }) {
  if (!tasks.length) return <p className="px-5 pb-4 text-sm text-ink-faint">Chưa có công việc nào trong khoảng thời gian này.</p>;
  return (
    <div className="overflow-x-auto px-5 pb-4">
      <table className="w-full min-w-[40rem] text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-ink-faint">
            <th className="py-2 font-semibold">Công việc</th>
            <th className="py-2 font-semibold">Độ phức tạp</th>
            <th className="py-2 font-semibold">Cột</th>
            <th className="py-2 font-semibold">Hạn</th>
            <th className="py-2 font-semibold">Hoàn thành</th>
            <th className="py-2 font-semibold">Tiến độ</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {tasks.map((t) => {
            const timeliness = TIMELINESS[t.timeliness] || TIMELINESS.pending;
            return (
              <tr key={t.taskId}>
                <td className="py-2 pr-3 font-medium text-ink">{t.title}</td>
                <td className="py-2 pr-3 text-ink-soft" title={t.complexitySource === "story_points" ? "Theo story point của hạng mục backlog" : `Theo độ ưu tiên ${PRIORITY[t.priority] || ""}`}>
                  {t.complexity} điểm
                  {t.assigneeCount > 1 && <span className="text-xs text-ink-faint"> · chia {t.assigneeCount} người</span>}
                </td>
                <td className="py-2 pr-3 text-ink-soft">{t.columnName}</td>
                <td className="py-2 pr-3 text-ink-soft">{formatDate(t.dueDate) || "—"}</td>
                <td className="py-2 pr-3 text-ink-soft">{formatDate(t.completedAt) || "—"}</td>
                <td className="py-2">
                  <Badge tone={timeliness.tone}>{timeliness.label}</Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function MemberRow({ member, expanded, onToggle }) {
  const level = PERFORMANCE_LEVELS[member.level] || PERFORMANCE_LEVELS.no_data;
  return (
    <li className="card-raised overflow-hidden">
      <button type="button" onClick={onToggle} aria-expanded={expanded} className="grid w-full items-center gap-4 p-5 text-left md:grid-cols-[minmax(0,15rem)_5.5rem_minmax(0,1fr)_auto]">
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={member.name} url={member.avatarUrl} />
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 truncate font-semibold text-ink">
              {member.name}
              {member.isLeader && <Crown size={14} className="shrink-0 text-amber-500" aria-label="Trưởng nhóm" />}
            </span>
            <span className="flex flex-wrap items-center gap-x-3 text-xs text-ink-faint">
              <span>
                {member.completedCount}/{member.assignedCount} việc xong
              </span>
              {member.overdueCount > 0 && (
                <span className="flex items-center gap-1 text-rose-600">
                  <AlertTriangle size={12} /> {member.overdueCount} quá hạn
                </span>
              )}
              <span className="flex items-center gap-1">
                <MessageSquare size={12} /> {member.commentCount}
              </span>
            </span>
          </span>
        </span>

        <span className="text-center">
          <span className={`block font-display text-3xl font-extrabold ${scoreColor(member.score)}`}>{member.score ?? "—"}</span>
          <Badge tone={level.tone} className="mt-1">
            {level.label}
          </Badge>
        </span>

        <span className="grid gap-4 sm:grid-cols-3">
          <Meter label="Đóng góp" value={member.contributionPercent} hint={`${member.deliveredPoints} điểm đã xong`} />
          <Meter label="Hoàn thành" value={member.assignedCount ? member.completionPercent : null} hint={`trên ${member.workloadPoints} điểm được giao`} tone="bg-emerald-500" />
          <Meter label="Đúng hạn" value={member.onTimePercent} hint={member.onTimePercent == null ? "chưa có việc có hạn" : "việc có hạn"} tone="bg-sky-500" />
        </span>

        <ChevronDown size={18} className={`justify-self-end text-ink-faint transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      {member.notes?.length > 0 && (
        <ul className="flex flex-wrap gap-2 px-5 pb-4">
          {member.notes.map((note) => (
            <li key={note} className="rounded-full bg-sunken px-3 py-1 text-xs text-ink-soft">
              {note}
            </li>
          ))}
        </ul>
      )}
      {expanded && <TaskTable tasks={member.tasks || []} />}
    </li>
  );
}

export default function MemberPerformancePanel({ groupId }) {
  const perf = useMemberPerformance({ groupId });

  return (
    <section className="space-y-4">
      <div className="card-raised space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="icon-tile h-9 w-9 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            <Trophy size={18} />
          </span>
          <h2 className="mr-auto font-display text-lg font-bold text-ink">Đánh giá thành viên</h2>
          <div className="flex rounded-lg border border-line-strong p-0.5" role="group" aria-label="Khoảng thời gian">
            {PERFORMANCE_RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => perf.setRange(r.key)}
                aria-pressed={perf.range === r.key}
                className={`rounded-md px-3 py-1 text-sm font-semibold ${perf.range === r.key ? "bg-brand-500 text-white" : "text-ink-soft hover:text-ink"}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          {perf.range === "custom" && (
            <span className="flex items-center gap-2">
              <input type="date" className={FIELD} aria-label="Từ ngày" value={perf.custom.from} onChange={(e) => perf.setCustom("from", e.target.value)} />
              <input type="date" className={FIELD} aria-label="Đến ngày" value={perf.custom.to} onChange={(e) => perf.setCustom("to", e.target.value)} />
            </span>
          )}
          <button type="button" onClick={perf.reload} className="btn-icon" aria-label="Tải lại">
            <RefreshCw size={16} />
          </button>
        </div>
        <Guide content={GUIDES.memberPerformance} align="start" />
        <TeamSummary team={perf.team} />
      </div>

      {perf.loading && !perf.members.length ? (
        <p className="card-raised px-6 py-12 text-center text-sm text-ink-faint">Đang tính điểm...</p>
      ) : perf.error ? (
        <p className="card-raised px-6 py-12 text-center text-sm text-rose-600">{perf.error}</p>
      ) : perf.members.length === 0 ? (
        <p className="card-raised px-6 py-12 text-center text-sm text-ink-faint">Nhóm chưa có thành viên.</p>
      ) : (
        <ul className="space-y-3">
          {perf.members.map((m) => (
            <MemberRow key={m.memberId} member={m} expanded={perf.expandedId === m.memberId} onToggle={() => perf.toggleMember(m.memberId)} />
          ))}
        </ul>
      )}
    </section>
  );
}
