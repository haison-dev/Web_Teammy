import Avatar from "@/shared/components/Avatar";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarPlus, Crown, MailOpen } from "lucide-react";
import EmptyState from "@/shared/components/ui/EmptyState";
import Guide from "@/shared/components/ui/Guide";
import Badge from "@/shared/components/ui/Badge";
import { GUIDES } from "@/shared/constants/guides";
import RecentGroupActivity from "@/features/groups/components/RecentGroupActivity";
import { timeAgoFrom } from "@/shared/utils/formatUtils";
import ProfilePreviewModal from "@/features/profile/components/ProfilePreviewModal";
import { useProfilePreviewTarget } from "@/features/profile/hooks/useProfilePreviewTarget";
import UpcomingMeetings from "@/features/meetings/components/UpcomingMeetings";
import CandidateSuggestions from "@/features/groups/components/CandidateSuggestions";

// Nội dung các tab của trang chi tiết nhóm. page: kết quả useGroupDetailPage.

/** Khối nội dung có tiêu đề nhỏ và phần phụ bên phải. */
function Panel({ title, aside, children, className = "" }) {
  return (
    <section className={`card-raised p-6 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const isLeaderMember = (member) => String(member.role || "").toLowerCase() === "leader";

/** Tab Tổng quan: mô tả, đề tài, mentor, tiến độ, hoạt động gần đây, thành viên. */
export function OverviewTab({ page, members }) {
  const { group } = page;
  const mentor = group.mentors[0];
  const progress = Math.round(group.progress || 0);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-5">
        <UpcomingMeetings groupId={group.id} />
        <Panel title="Giới thiệu nhóm">
          <p className={`mt-3 whitespace-pre-line text-[15px] leading-7 ${page.descriptionText ? "text-ink-soft" : "text-ink-faint"}`}>
            {page.descriptionText || "Nhóm chưa có mô tả."}
          </p>
        </Panel>

        <div className="grid gap-5 sm:grid-cols-2">
          <Panel title="Đề tài">
            {group.topicName ? (
              <p className="mt-3 font-display text-lg font-bold leading-snug text-ink">{group.topicName}</p>
            ) : (
              <>
                <p className="mt-3 text-sm text-ink-faint">Nhóm chưa có đề tài.</p>
                <Link to="/discover" className="btn-soft mt-3 px-4 py-1.5 text-sm">
                  Chọn đề tài
                </Link>
              </>
            )}
          </Panel>
          <Panel title="Mentor">
            {mentor ? (
              <div className="mt-3 flex items-center gap-3">
                <Avatar name={mentor.displayName || mentor.name} url={mentor.avatarUrl} />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{mentor.displayName || mentor.name}</p>
                  <p className="truncate text-sm text-ink-faint">{mentor.email}</p>
                </div>
                {!page.isMentor && !page.isReadOnly && (
                  <Link to={`/mentors/${mentor.userId}/schedule`} className="btn-outline ml-auto shrink-0 px-3 py-2 text-sm">
                    <CalendarPlus size={15} /> Đặt lịch hẹn
                  </Link>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-ink-faint">Chưa có mentor hướng dẫn.</p>
            )}
          </Panel>
        </div>

        <Panel
          title="Hoạt động gần đây"
          aside={
            <Link to={`${page.workspacePath}?tab=activity`} className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300">
              Xem tất cả <ArrowRight size={14} />
            </Link>
          }
        >
          <RecentGroupActivity groupId={page.group?.id} emptyText="Nhóm chưa có hoạt động nào. Vào không gian làm việc để bắt đầu." />
        </Panel>
      </div>

      <div className="space-y-5">
        <Panel title="Tiến độ dự án" aside={<span className="font-display text-2xl font-extrabold text-ink">{progress}%</span>}>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-sunken">
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.min(100, progress)}%` }} />
          </div>
        </Panel>

        <Panel title="Thành viên" aside={<Badge>{members.length}/{group.maxMembers}</Badge>}>
          <ul className="mt-4 space-y-3">
            {members.map((m) => (
              <li key={m.id || m.email} className="flex items-center gap-3">
                <Avatar name={m.name} url={m.avatarUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
                    {m.name || m.email}
                    {isLeaderMember(m) && <Crown size={13} className="shrink-0 text-amber-500" />}
                  </p>
                  <p className="truncate text-xs text-ink-faint">{m.email}</p>
                </div>
              </li>
            ))}
            {Array.from({ length: Math.max(0, group.maxMembers - members.length) }, (_, i) => (
              <li key={`empty-${i}`} className="flex items-center gap-3">
                <span className="h-8 w-8 rounded-full border-2 border-dashed border-line-strong" />
                <span className="text-sm text-ink-faint">Chỗ trống</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

/** Tab Thành viên: danh sách đầy đủ, trưởng nhóm được chuyển quyền và mời ra khỏi nhóm. */
export function MembersTab({ page, members, currentEmail }) {
  const canManage = page.group.canEdit && !page.isReadOnly;
  const preview = useProfilePreviewTarget();
  // Chỉ trưởng nhóm của nhóm còn chỗ mới cần gợi ý ứng viên.
  const canSuggest = canManage && members.length < page.group.maxMembers;
  return (
    <div className="space-y-5">
      {canSuggest && <CandidateSuggestions groupId={page.group.id} />}
    <section className="card-raised overflow-hidden">
      <ProfilePreviewModal open={Boolean(preview.target)} userId={preview.target?.userId} fallback={preview.target ?? {}} onClose={preview.hide} />
      <ul className="divide-y divide-line">
        {members.map((m) => {
          const leader = isLeaderMember(m);
          const isMe = (m.email || "").toLowerCase() === currentEmail;
          return (
            <li key={m.id || m.email} className="flex flex-wrap items-center gap-4 px-6 py-4">
              <Avatar name={m.name} url={m.avatarUrl} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  <button type="button" className="hover:underline" onClick={() => preview.show({ userId: m.id, name: m.name, email: m.email, avatarUrl: m.avatarUrl })}>
                    {m.name || m.email}
                  </button>
                  {isMe && <Badge tone="blue">Bạn</Badge>}
                  {leader && (
                    <Badge tone="amber" icon={<Crown size={11} />}>
                      Trưởng nhóm
                    </Badge>
                  )}
                </p>
                <p className="truncate text-sm text-ink-faint">
                  {m.email}
                  {m.joinedAt && ` · tham gia ${timeAgoFrom(m.joinedAt)}`}
                </p>
              </div>
              {canManage && !leader && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => page.detail.handleTransferLeader(m)} className="btn-outline px-3.5 py-1.5 text-sm">
                    Chuyển trưởng nhóm
                  </button>
                  <button type="button" onClick={() => page.detail.handleKickMember(m.id, m.name)} className="btn-danger px-3.5 py-1.5 text-sm">
                    Mời ra khỏi nhóm
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
    </div>
  );
}

/** Tab Lời mời mentor (trưởng nhóm): mentor tự đề nghị hướng dẫn nhóm, trưởng nhóm chấp nhận hoặc từ chối. */
export function MentorInvitationsTab({ page }) {
  return (
    <div className="space-y-4">
      <Guide content={GUIDES.mentorRequests} />
      {page.pendingLoading ? (
        <p className="py-10 text-center text-sm text-ink-faint">Đang tải...</p>
      ) : page.pendingInvitations.length === 0 ? (
        <EmptyState icon={<MailOpen size={22} />} title="Chưa có lời mời nào" description="Mentor muốn hướng dẫn nhóm sẽ xuất hiện ở đây." />
      ) : (
        <section className="card-raised overflow-hidden">
          <ul className="divide-y divide-line">
            {page.pendingInvitations.map((inv) => {
              const name = inv.displayName || inv.mentorName || inv.name || inv.email || "Mentor";
              return (
                <li key={inv.id} className="flex flex-wrap items-start gap-4 px-6 py-4">
                  <Avatar name={name} url={inv.avatarUrl} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{name}</p>
                    <p className="text-sm text-ink-faint">
                      {inv.email}
                      {inv.createdAt && ` · ${timeAgoFrom(inv.createdAt)}`}
                    </p>
                    {inv.topicTitle && <p className="mt-1 text-sm text-ink-soft">Đề tài: {inv.topicTitle}</p>}
                    {inv.message && <p className="mt-2 rounded-2xl bg-sunken px-3 py-2 text-sm leading-6 text-ink-soft">{inv.message}</p>}
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => page.respondMentorInvitation("reject", inv)} className="btn-ghost px-4 py-1.5 text-sm">
                      Từ chối
                    </button>
                    <button type="button" onClick={() => page.respondMentorInvitation("accept", inv)} className="btn-primary px-4 py-1.5 text-sm">
                      Chấp nhận
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
