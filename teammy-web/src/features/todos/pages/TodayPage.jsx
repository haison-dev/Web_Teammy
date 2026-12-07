import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, LayoutDashboard, MessageSquare, Newspaper, PartyPopper, RefreshCw } from "lucide-react";
import { useTodayPage } from "@/features/todos/hooks/useTodayPage";
import TodoCard from "@/features/todos/components/TodoCard";
import JourneyTrack from "@/features/groups/components/JourneyTrack";
import PageHeader from "@/shared/components/ui/PageHeader";
import { GroupStatusBadge } from "@/shared/components/ui/Badge";
import Avatar from "@/shared/components/Avatar";
import { GUIDES } from "@/shared/constants/guides";
import UpcomingMeetings from "@/features/meetings/components/UpcomingMeetings";
import UpcomingSchedule from "@/features/schedule/components/UpcomingSchedule";

// Trang chủ của sinh viên: việc cần làm chia theo mức ưu tiên (cột trái), nhóm hiện tại và lối tắt (cột phải).
// Logic: useTodayPage.

const WEEKDAYS = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];

const todayLabel = () => {
  const d = new Date();
  return `${WEEKDAYS[d.getDay()]}, ngày ${d.getDate()} tháng ${d.getMonth() + 1}`;
};

function ListSkeleton() {
  return (
    <ul className="space-y-3" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <li key={i} className="card-raised flex items-center gap-4 p-5">
          <span className="h-11 w-11 animate-pulse rounded-2xl bg-sunken" />
          <span className="flex-1 space-y-2">
            <span className="block h-4 w-2/3 animate-pulse rounded-full bg-sunken" />
            <span className="block h-3 w-1/2 animate-pulse rounded-full bg-sunken" />
          </span>
        </li>
      ))}
    </ul>
  );
}

function AllDone() {
  return (
    <div className="card-raised flex flex-col items-center px-6 py-14 text-center">
      <span className="icon-tile h-14 w-14 bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
        <PartyPopper size={26} />
      </span>
      <p className="mt-4 font-display text-xl font-bold text-ink">Không còn việc nào đang chờ</p>
      <p className="mt-1 max-w-sm text-sm leading-6 text-ink-soft">Bạn đã xử lý hết. Ghé diễn đàn hoặc bảng công việc của nhóm để xem có gì mới.</p>
    </div>
  );
}

function GroupSnapshot({ group }) {
  return (
    <section className="card-raised p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Nhóm của bạn</p>
          <Link to={`/my-group/${group.id}`} className="mt-1 block truncate font-display text-lg font-bold text-ink hover:text-brand-600">
            {group.name}
          </Link>
        </div>
        <GroupStatusBadge status={group.status} />
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="flex -space-x-2">
          {group.people.slice(0, 5).map((p) => (
            <Avatar key={p.userId} name={p.displayName} url={p.avatarUrl} size="sm" className="ring-2 ring-surface" />
          ))}
        </div>
        <span className="text-sm text-ink-soft">
          {group.members}/{group.maxMembers} thành viên
        </span>
      </div>

      <dl className="mt-4 space-y-2 rounded-2xl bg-sunken p-4 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-faint">Đề tài</dt>
          <dd className="truncate text-right font-medium text-ink">{group.topicTitle || "Chưa có"}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-faint">Mentor</dt>
          <dd className="truncate text-right font-medium text-ink">{group.mentorName || "Chưa có"}</dd>
        </div>
      </dl>

      <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-ink-faint">Lộ trình</p>
      <JourneyTrack journey={group.journey} layout="vertical" className="mt-3" />

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Link to={`/my-group/${group.id}`} className="btn-outline px-3 py-2 text-sm">
          Xem nhóm
        </Link>
        <Link to={`/my-group/${group.id}/workspace`} className="btn-soft px-3 py-2 text-sm">
          <LayoutDashboard size={15} /> Bảng việc
        </Link>
      </div>
    </section>
  );
}

const SHORTCUTS = [
  { to: "/forum", label: "Diễn đàn", text: "Bài tuyển thành viên, hồ sơ ứng viên", Icon: Newspaper },
  { to: "/discover", label: "Đề tài", text: "Kho đề tài của học kỳ", Icon: BookOpen },
  { to: "/messages", label: "Tin nhắn", text: "Trò chuyện với nhóm và mentor", Icon: MessageSquare },
];

export default function TodayPage() {
  const page = useTodayPage();

  const description = page.loading
    ? "Đang xem có việc gì chờ bạn..."
    : page.failed && page.total === 0
      ? "Chưa tải được danh sách việc."
      : page.total === 0
      ? "Hôm nay chưa có việc gì cần bạn xử lý."
      : page.highCount > 0
        ? `Có ${page.highCount} việc cần làm ngay, tổng cộng ${page.total} việc.`
        : `Có ${page.total} việc đang chờ, chưa có gì gấp.`;

  return (
    <div className="mx-auto">
      <PageHeader
        eyebrow={todayLabel()}
        title={`Chào ${page.firstName},`}
        description={description}
        guide={GUIDES.today}
        actions={
          <button type="button" onClick={page.reload} aria-label="Tải lại" title="Tải lại" className="btn-icon size-9">
            <RefreshCw size={16} />
          </button>
        }
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-8">
          <UpcomingSchedule to="/project-schedule" />
          <UpcomingMeetings />
          {page.loading ? (
            <ListSkeleton />
          ) : page.failed && page.total === 0 ? (
            <div className="card-raised px-6 py-10 text-center text-sm text-ink-soft">
              Không tải được danh sách việc.{" "}
              <button type="button" onClick={page.reload} className="font-semibold text-brand-600 hover:underline">
                Thử lại
              </button>
            </div>
          ) : page.sections.length === 0 ? (
            <AllDone />
          ) : (
            page.sections.map((section) => (
              <section key={section.key}>
                <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-ink">
                  {section.key === "high" && <span className="h-2 w-2 rounded-full bg-brand-500" />}
                  {section.title}
                  <span className="font-medium text-ink-faint">{section.items.length}</span>
                </h2>
                <ul className="space-y-3">
                  {section.items.map((todo, i) => (
                    <TodoCard
                      key={`${todo.kind}-${todo.refId || todo.groupId || i}`}
                      todo={todo}
                      busy={page.busyId === todo.refId}
                      onAccept={page.acceptInvitation}
                      onDecline={page.declineInvitation}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {page.group && <GroupSnapshot group={page.group} />}
          <nav aria-label="Lối tắt" className="card-raised divide-y divide-line overflow-hidden">
            {SHORTCUTS.map((item) => (
              <Link key={item.to} to={item.to} className="group flex items-center gap-3 px-5 py-3.5 hover:bg-sunken">
                <item.Icon size={18} className="shrink-0 text-ink-faint group-hover:text-brand-600" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{item.label}</span>
                  <span className="block truncate text-xs text-ink-faint">{item.text}</span>
                </span>
                <ArrowRight size={15} className="text-ink-faint transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </nav>
        </aside>
      </div>
    </div>
  );
}
