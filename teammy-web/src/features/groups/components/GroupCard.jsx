import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Crown, GraduationCap, LayoutDashboard, LogOut, UserRound } from "lucide-react";
import Avatar from "@/shared/components/Avatar";
import { GroupStatusBadge } from "@/shared/components/ui/Badge";
import JourneyTrack from "./JourneyTrack";
import { useActivationMinimum } from "@/features/groups/hooks/useActivationMinimum";
import { getGroupJourney } from "@/features/groups/utils/groupJourney";

// Thẻ lớn một nhóm trên trang Nhóm của tôi: tên, lộ trình, "bước tiếp theo", thông tin chính và hành động.
// group: kết quả normalizeGroup (groupUtils).

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

/** Gợi ý bước tiếp theo theo bước hiện tại của lộ trình. minMembers: sĩ số tối thiểu để xác nhận nhóm. */
const nextStepHint = (key, group, minMembers) => {
  if (group.status === "closed")
    return { text: "Nhóm đã đóng. Bảng công việc chỉ còn để xem lại.", to: `/my-group/${group.id}/workspace`, cta: "Xem bảng việc" };
  const missing = Math.max(0, minMembers - group.members);
  switch (key) {
    case "members":
      return group.isLeader
        ? { text: `Mời thêm ${missing} thành viên để đủ tối thiểu ${minMembers} người.`, to: `/my-group/${group.id}?invite=1`, cta: "Mời thành viên" }
        : { text: `Nhóm còn thiếu ${missing} thành viên. Trưởng nhóm đang tuyển thêm.` };
    case "topic":
      return group.isLeader
        ? { text: "Chọn một đề tài để gửi lời mời tới mentor phụ trách.", to: "/discover", cta: "Chọn đề tài" }
        : { text: "Trưởng nhóm sẽ chọn đề tài cho nhóm." };
    case "mentor":
      return { text: "Đang chờ mentor của đề tài chấp nhận hướng dẫn nhóm." };
    case "confirm":
      return group.isLeader
        ? { text: "Đã đủ điều kiện. Xác nhận nhóm để bắt đầu làm đồ án.", to: `/my-group/${group.id}`, cta: "Xác nhận nhóm" }
        : { text: "Đã đủ điều kiện. Chờ trưởng nhóm xác nhận nhóm." };
    default:
      return { text: "Nhóm đang làm đồ án. Theo dõi công việc trên bảng của nhóm.", to: `/my-group/${group.id}/workspace`, cta: "Mở bảng việc" };
  }
};

export default function GroupCard({ group, roleLabel, onView, onLeave }) {
  const minMembers = useActivationMinimum(group.maxMembers, group.semesterId);
  const journey = getGroupJourney({
    status: group.status,
    members: group.members,
    maxMembers: group.maxMembers,
    minMembers,
    hasTopic: Boolean(group.topicTitle),
    hasMentor: Boolean(group.mentor),
  });
  const hint = nextStepHint(journey.steps[journey.currentIndex].key, group, minMembers);
  // Backend không cho rời nhóm đang hoạt động; nhóm đã đóng chỉ còn để lưu lịch sử.
  const canLeave = !["active", "pending_close", "closed"].includes(group.status);
  const { description } = group;

  return (
    <article className="card-raised overflow-hidden">
      <div className="p-6 sm:p-7">
        <div className="flex flex-wrap items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-500 font-display text-xl font-bold text-white">
            {initials(group.title)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={onView} className="truncate text-left font-display text-xl font-bold text-ink hover:text-brand-600">
                {group.title}
              </button>
              <GroupStatusBadge status={group.status} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className="flex items-center gap-1">
                {group.isLeader && <Crown size={14} className="text-amber-500" />}
                {roleLabel}
              </span>
              {group.field && (
                <span className="flex items-center gap-1">
                  <GraduationCap size={14} /> {group.field}
                </span>
              )}
              {group.semesterLabel && <span>{group.semesterLabel}</span>}
            </p>
          </div>
        </div>

        {description && <p className="mt-4 line-clamp-2 text-[15px] leading-7 text-ink-soft">{description}</p>}

        <div className="mt-6 rounded-3xl bg-sunken px-3 pb-4 pt-5">
          <JourneyTrack journey={journey} />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3 dark:border-brand-500/25 dark:bg-brand-500/10">
          <p className="text-sm leading-6 text-ink">
            <span className="font-bold text-brand-700 dark:text-brand-300">Bước tiếp theo: </span>
            {hint.text}
          </p>
          {hint.to && (
            <Link to={hint.to} className="btn-primary px-4 py-2 text-sm">
              {hint.cta} <ArrowRight size={15} />
            </Link>
          )}
        </div>

        <dl className="mt-6 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Thành viên</dt>
            <dd className="mt-2 flex items-center gap-2">
              {group.memberPreview.length > 0 && (
                <span className="flex -space-x-2">
                  {group.memberPreview.slice(0, 5).map((m) => (
                    <Avatar key={m.id} name={m.name} url={m.avatar || undefined} size="sm" className="ring-2 ring-surface" />
                  ))}
                </span>
              )}
              <span className="text-sm font-semibold text-ink">
                {group.members}/{group.maxMembers}
              </span>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-ink-faint">
              <BookOpen size={12} /> Đề tài
            </dt>
            <dd className={`mt-2 truncate text-sm ${group.topicTitle ? "font-semibold text-ink" : "text-ink-faint"}`}>{group.topicTitle || "Chưa có"}</dd>
          </div>
          <div className="min-w-0">
            <dt className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-ink-faint">
              <UserRound size={12} /> Mentor
            </dt>
            <dd className={`mt-2 truncate text-sm ${group.mentor ? "font-semibold text-ink" : "text-ink-faint"}`}>{group.mentor || "Chưa có"}</dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-sunken/50 px-6 py-4 sm:px-7">
        <button type="button" onClick={onView} className="btn-ink px-4 py-2 text-sm">
          Vào trang nhóm
        </button>
        <Link to={`/my-group/${group.id}/workspace`} className="btn-outline px-4 py-2 text-sm">
          <LayoutDashboard size={15} /> Bảng công việc
        </Link>
        {canLeave && (
          <button type="button" onClick={onLeave} className="btn-ghost ml-auto px-3 py-2 text-sm hover:text-rose-600">
            <LogOut size={15} /> Rời nhóm
          </button>
        )}
      </div>
    </article>
  );
}
