import { Link } from "react-router-dom";
import { BookOpen, Crown, LayoutDashboard, MailOpen, UserRound } from "lucide-react";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

// Nội dung các tab của trang chi tiết nhóm. page: kết quả useGroupDetailPage.

const CARD = "rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900";
const CARD_TITLE = "text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400";

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

const isLeaderMember = (member) => String(member.role || "").toLowerCase() === "leader";

function Avatar({ name, url, size = "h-10 w-10" }) {
  return url ? (
    <img src={url} alt="" className={`${size} shrink-0 rounded-full object-cover`} />
  ) : (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200`}>
      {initials(name)}
    </span>
  );
}

/** Tab Tổng quan: mô tả, đề tài, mentor, tiến độ, hoạt động gần đây, thành viên. */
export function OverviewTab({ page, members }) {
  const { group } = page;
  const mentor = group.mentors[0];

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-4">
        <section className={`${CARD} p-6`}>
          <p className={CARD_TITLE}>Giới thiệu nhóm</p>
          <p className={`mt-3 whitespace-pre-line leading-7 ${page.descriptionText ? "text-slate-700 dark:text-slate-300" : "text-slate-400 dark:text-slate-500"}`}>
            {page.descriptionText || "Nhóm chưa có mô tả."}
          </p>
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <section className={`${CARD} p-6`}>
            <p className={`${CARD_TITLE} flex items-center gap-1.5`}>
              <BookOpen size={13} /> Đề tài
            </p>
            {group.topicName ? (
              <p className="mt-3 font-semibold leading-snug text-slate-900 dark:text-slate-100">{group.topicName}</p>
            ) : (
              <>
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Nhóm chưa có đề tài.</p>
                <Link to="/discover" className="mt-2 inline-block text-sm font-medium text-blue-700 hover:underline dark:text-blue-300">
                  Chọn đề tài →
                </Link>
              </>
            )}
          </section>
          <section className={`${CARD} p-6`}>
            <p className={`${CARD_TITLE} flex items-center gap-1.5`}>
              <UserRound size={13} /> Mentor
            </p>
            {mentor ? (
              <div className="mt-3 flex items-center gap-3">
                <Avatar name={mentor.displayName || mentor.name} url={mentor.avatarUrl} />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{mentor.displayName || mentor.name}</p>
                  <p className="truncate text-sm text-slate-500 dark:text-slate-400">{mentor.email}</p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Chưa có mentor hướng dẫn.</p>
            )}
          </section>
        </div>

        <section className={`${CARD} p-6`}>
          <div className="flex items-center justify-between">
            <p className={CARD_TITLE}>Hoạt động gần đây</p>
            <Link to={page.workspacePath} className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
              <LayoutDashboard size={14} /> Mở bảng công việc
            </Link>
          </div>
          {page.recentActivity.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Chưa có công việc nào. Tạo công việc đầu tiên trong không gian làm việc.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {page.recentActivity.map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="truncate text-slate-800 dark:text-slate-200">{task.title}</span>
                  <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">{timeAgoFrom(task.updatedAt || task.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="space-y-4">
        <section className={`${CARD} p-6`}>
          <div className="flex items-center justify-between text-sm">
            <p className={CARD_TITLE}>Tiến độ dự án</p>
            <span className="font-semibold text-slate-900 dark:text-slate-100">{Math.round(group.progress || 0)}%</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-blue-600 dark:bg-blue-400" style={{ width: `${Math.min(100, group.progress || 0)}%` }} />
          </div>
        </section>

        <section className={`${CARD} p-6`}>
          <p className={CARD_TITLE}>
            Thành viên ({members.length}/{group.maxMembers})
          </p>
          <ul className="mt-3 space-y-3">
            {members.map((m) => (
              <li key={m.id || m.email} className="flex items-center gap-3">
                <Avatar name={m.name} url={m.avatarUrl} size="h-9 w-9" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {m.name || m.email}
                    {isLeaderMember(m) && <Crown size={13} className="shrink-0 text-amber-600 dark:text-amber-400" />}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">{m.email}</p>
                </div>
              </li>
            ))}
            {Array.from({ length: Math.max(0, group.maxMembers - members.length) }, (_, i) => (
              <li key={`empty-${i}`} className="flex items-center gap-3">
                <span className="h-9 w-9 rounded-full border-2 border-dashed border-slate-300 dark:border-slate-700" />
                <span className="text-sm text-slate-400 dark:text-slate-500">Chỗ trống</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

/** Tab Thành viên: danh sách đầy đủ, trưởng nhóm được chuyển quyền và mời ra khỏi nhóm. */
export function MembersTab({ page, members, currentEmail }) {
  const canManage = page.group.canEdit && !page.isReadOnly;
  return (
    <section className={CARD}>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {members.map((m) => {
          const leader = isLeaderMember(m);
          const isMe = (m.email || "").toLowerCase() === currentEmail;
          return (
            <li key={m.id || m.email} className="flex flex-wrap items-center gap-4 px-6 py-4">
              <Avatar name={m.name} url={m.avatarUrl} size="h-11 w-11" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
                  {m.name || m.email}
                  {isMe && <span className="text-xs font-normal text-slate-400">(bạn)</span>}
                  {leader && (
                    <span className="flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
                      <Crown size={11} /> Trưởng nhóm
                    </span>
                  )}
                </p>
                <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                  {m.email}
                  {m.joinedAt && ` · tham gia ${timeAgoFrom(m.joinedAt)}`}
                </p>
              </div>
              {canManage && !leader && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => page.detail.handleTransferLeader(m)}
                    className="btn-outline px-3.5 py-1.5 text-sm"
                  >
                    Chuyển trưởng nhóm
                  </button>
                  <button
                    type="button"
                    onClick={() => page.detail.handleKickMember(m.id, m.name)}
                    className="btn-danger px-3.5 py-1.5 text-sm"
                  >
                    Mời ra khỏi nhóm
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Tab Lời mời mentor (trưởng nhóm): mentor tự đề nghị hướng dẫn nhóm, trưởng nhóm chấp nhận hoặc từ chối. */
export function MentorInvitationsTab({ page }) {
  if (page.pendingLoading) return <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">Đang tải...</p>;
  if (page.pendingInvitations.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 px-6 py-14 text-center dark:border-slate-700">
        <MailOpen size={22} className="mx-auto text-slate-400" />
        <p className="mt-3 font-semibold text-slate-900 dark:text-slate-100">Chưa có lời mời nào</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Mentor muốn hướng dẫn nhóm sẽ xuất hiện ở đây.</p>
      </div>
    );
  }
  return (
    <section className={CARD}>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {page.pendingInvitations.map((inv) => {
          const name = inv.displayName || inv.mentorName || inv.name || inv.email || "Mentor";
          return (
            <li key={inv.id} className="flex flex-wrap items-start gap-4 px-6 py-4">
              <Avatar name={name} url={inv.avatarUrl} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">{name}</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {inv.email}
                  {inv.createdAt && ` · ${timeAgoFrom(inv.createdAt)}`}
                </p>
                {inv.message && <p className="mt-2 rounded-xl bg-stone-50 px-3 py-2 text-sm leading-6 text-slate-700 dark:bg-slate-950 dark:text-slate-300">{inv.message}</p>}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => page.respondMentorInvitation("reject", inv)}
                  className="btn-outline px-4 py-1.5 text-sm"
                >
                  Từ chối
                </button>
                <button
                  type="button"
                  onClick={() => page.respondMentorInvitation("accept", inv)}
                  className="btn-primary px-4 py-1.5 text-sm"
                >
                  Chấp nhận
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
