import { Link } from "react-router-dom";
import { BookOpen, Crown, GraduationCap, LayoutDashboard, LogOut, UserRound } from "lucide-react";

// Thẻ một nhóm trên trang Nhóm của tôi. group: kết quả normalizeGroup (groupUtils).

const GROUP_STATUS = {
  recruiting: { label: "Đang tuyển", className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300" },
  active: { label: "Đang hoạt động", className: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300" },
  pending_close: { label: "Chờ đóng nhóm", className: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300" },
  closed: { label: "Đã đóng", className: "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400" },
};

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

function Bar({ value, className }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div className={`h-full rounded-full ${className}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export default function GroupCard({ group, roleLabel, onView, onLeave }) {
  const status = GROUP_STATUS[group.status] || { label: group.status, className: GROUP_STATUS.closed.className };
  const memberPercent = group.maxMembers ? (group.members / group.maxMembers) * 100 : 0;
  const description = group.description === "No description yet." ? "" : group.description;

  return (
    <article className="card-raised border-l-4 border-l-amber-500 p-6 dark:border-l-amber-500">
      {/* Đầu thẻ */}
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-100 font-display text-xl font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          {initials(group.title)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onView} className="truncate text-left font-display text-lg font-bold text-slate-900 hover:underline dark:text-slate-100">
              {group.title}
            </button>
            <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${status.className}`}>{status.label}</span>
            <span className="flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-0.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
              {group.isLeader && <Crown size={12} className="text-amber-600 dark:text-amber-400" />}
              {roleLabel}
            </span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
            {group.field && (
              <span className="flex items-center gap-1.5">
                <GraduationCap size={14} /> {group.field}
              </span>
            )}
            {group.semesterLabel && <span>{group.semesterLabel}</span>}
          </p>
        </div>
      </div>

      {description && <p className="mt-4 line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-400">{description}</p>}

      {/* Đề tài và mentor */}
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 px-4 py-3 dark:border-slate-800">
          <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <BookOpen size={13} /> Đề tài
          </dt>
          <dd className="mt-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
            {group.topicTitle || (
              <Link to="/discover" className="font-normal text-blue-700 hover:underline dark:text-blue-300">
                Chưa có, chọn đề tài →
              </Link>
            )}
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-200 px-4 py-3 dark:border-slate-800">
          <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <UserRound size={13} /> Mentor
          </dt>
          <dd className={`mt-1 truncate text-sm ${group.mentor ? "font-medium text-slate-900 dark:text-slate-100" : "text-slate-500 dark:text-slate-400"}`}>
            {group.mentor || "Chưa có mentor"}
          </dd>
        </div>
      </dl>

      {/* Thành viên và tiến độ */}
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600 dark:text-slate-400">Thành viên</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {group.members}/{group.maxMembers}
            </span>
          </div>
          <div className="mt-2">
            <Bar value={memberPercent} className="bg-amber-500" />
          </div>
          {group.memberPreview.length > 0 && (
            <div className="mt-3 flex -space-x-2">
              {group.memberPreview.slice(0, 6).map((m) =>
                m.avatar ? (
                  <img key={m.id} src={m.avatar} alt={m.name} title={m.name} className="h-8 w-8 rounded-full object-cover ring-2 ring-white dark:ring-slate-900" />
                ) : (
                  <span
                    key={m.id}
                    title={m.name}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-[11px] font-semibold text-slate-700 ring-2 ring-white dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-900"
                  >
                    {initials(m.name)}
                  </span>
                ),
              )}
            </div>
          )}
        </div>
        <div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600 dark:text-slate-400">Tiến độ dự án</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">{Math.round(group.progress)}%</span>
          </div>
          <div className="mt-2">
            <Bar value={group.progress} className="bg-blue-600 dark:bg-blue-400" />
          </div>
        </div>
      </div>

      {/* Hành động */}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-5 dark:border-slate-800">
        <button
          type="button"
          onClick={onView}
          className="btn-primary px-4 py-2 text-sm"
        >
          Xem nhóm
        </button>
        <Link
          to={`/my-group/${group.id}/workspace`}
          className="btn-outline flex items-center gap-1.5 px-4 py-2 text-sm"
        >
          <LayoutDashboard size={15} /> Không gian làm việc
        </Link>
        <button
          type="button"
          onClick={onLeave}
          className="btn-danger ml-auto flex items-center gap-1.5 px-3 py-2 text-sm"
        >
          <LogOut size={15} /> Rời nhóm
        </button>
      </div>
    </article>
  );
}
