import { Link } from "react-router-dom";
import dayjs from "dayjs";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  GraduationCap,
  Hourglass,
  Inbox,
  MailPlus,
  Power,
  ShieldCheck,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";

// Một việc trên trang Việc cần làm. todo: phần tử của GET /todos.
// Mỗi loại việc (kind) có icon, màu và nút dẫn tới đúng chỗ xử lý.

const TONE = {
  brand: "bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300",
  green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  sky: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  neutral: "bg-sunken text-ink-soft",
};

const KINDS = {
  invitation: { Icon: MailPlus, tone: "brand" },
  mentor_invitation: { Icon: GraduationCap, tone: "violet", cta: "Xem lời mời", to: () => "/mentor/invitations" },
  no_group: { Icon: Users, tone: "brand" },
  applications: { Icon: Inbox, tone: "sky", cta: "Duyệt đơn", to: () => "/my-group" },
  recruit: { Icon: UserPlus, tone: "green", cta: "Mời thành viên", to: (t) => `/my-group/${t.groupId}?invite=1` },
  choose_topic: { Icon: BookOpen, tone: "violet", cta: "Chọn đề tài", to: () => "/discover" },
  wait_mentor: { Icon: Hourglass, tone: "neutral", cta: "Xem nhóm", to: (t) => `/my-group/${t.groupId}` },
  activate: { Icon: ShieldCheck, tone: "green", cta: "Xác nhận nhóm", to: (t) => `/my-group/${t.groupId}` },
  task_due: { Icon: CalendarClock, tone: "rose", cta: "Mở bảng việc", to: (t) => `/my-group/${t.groupId}/workspace` },
  report_pending: { Icon: ShieldCheck, tone: "rose", cta: "Xử lý báo cáo", to: (_, role) => role === "admin" ? "/admin/moderation" : "/moderator/reports/moderation" },
  group_stalled: { Icon: Users, tone: "rose", cta: "Điều phối nhóm", to: (t) => `/moderator/group/${t.groupId}/workspace?tab=members` },
  inactive_member: { Icon: UserX, tone: "neutral", cta: "Xem thành viên", to: (t) => `/moderator/group/${t.groupId}/workspace?tab=members` },
  students_unassigned: { Icon: UserPlus, tone: "brand", cta: "Xem sinh viên", to: () => "/moderator/group/monitoring" },
  mentors_at_capacity: { Icon: GraduationCap, tone: "violet", cta: "Xem tải hướng dẫn", to: () => "/moderator/group/monitoring" },
  close_request: { Icon: Power, tone: "rose", cta: "Xem nhóm", to: (t) => `/mentor/my-groups/${t.groupId}` },
};

/** "Hôm nay", "còn 3 ngày", "quá hạn 2 ngày". */
const dueLabel = (iso) => {
  const days = dayjs(iso).startOf("day").diff(dayjs().startOf("day"), "day");
  if (days === 0) return { text: "Hạn hôm nay", late: false };
  if (days < 0) return { text: `Quá hạn ${-days} ngày`, late: true };
  return { text: `Còn ${days} ngày · ${dayjs(iso).format("DD/MM")}`, late: false };
};

export default function TodoCard({ todo, role, busy, onAccept, onDecline }) {
  const kind = KINDS[todo.kind] || { Icon: Inbox, tone: "neutral" };
  const { Icon } = kind;
  const due = todo.dueAt && todo.kind === "task_due" ? dueLabel(todo.dueAt) : null;

  return (
    <li className="card-raised flex flex-col gap-4 p-4 transition-shadow hover:shadow-pop sm:flex-row sm:items-center sm:p-5">
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <span className={`icon-tile h-11 w-11 ${TONE[kind.tone]}`}>
          <Icon size={20} />
        </span>
        <div className="min-w-0">
          <p className="font-semibold leading-snug text-ink">{todo.title}</p>
          {todo.detail && <p className="mt-0.5 text-sm leading-6 text-ink-soft">{todo.detail}</p>}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-faint">
            {todo.groupName && todo.kind !== "invitation" && <span>Nhóm {todo.groupName}</span>}
            {due && <span className={due.late ? "font-semibold text-rose-600 dark:text-rose-400" : ""}>{due.text}</span>}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 gap-2 sm:justify-end">
        {todo.kind === "invitation" ? (
          <>
            <button type="button" disabled={busy} onClick={() => onDecline(todo)} className="btn-ghost flex-1 px-4 py-2 text-sm sm:flex-none">
              Từ chối
            </button>
            <button type="button" disabled={busy} onClick={() => onAccept(todo)} className="btn-primary flex-1 px-4 py-2 text-sm sm:flex-none">
              {busy ? "Đang xử lý..." : "Vào nhóm"}
            </button>
          </>
        ) : todo.kind === "no_group" ? (
          <>
            <Link to="/forum" className="btn-outline flex-1 px-4 py-2 text-sm sm:flex-none">
              Tìm nhóm
            </Link>
            <Link to="/my-group?create=1" className="btn-primary flex-1 px-4 py-2 text-sm sm:flex-none">
              Tạo nhóm
            </Link>
          </>
        ) : (
          kind.to && (
            <Link
              to={kind.to(todo, role)}
              className={`${todo.priority === "high" ? "btn-ink" : "btn-outline"} w-full px-4 py-2 text-sm sm:w-auto`}
            >
              {kind.cta}
              <ArrowRight size={15} />
            </Link>
          )
        )}
      </div>
    </li>
  );
}
