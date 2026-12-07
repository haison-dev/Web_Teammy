import DashboardTodos from "@/features/todos/components/DashboardTodos";
import UpcomingMeetings from "@/features/meetings/components/UpcomingMeetings";
import UpcomingSchedule from "@/features/schedule/components/UpcomingSchedule";
import { Clock, LayoutDashboard, ClipboardList, TrendingUp, Users, UsersRound } from "lucide-react";
import { useMentorDashboard } from "@/features/dashboard/hooks/useMentorDashboard";
import { AdminPage, EmptyBlock, Panel, ProgressBar, StatCard } from "@/shared/components/admin/AdminUi";
import { GUIDES } from "@/shared/constants/guides";

// Dashboard mentor: số nhóm đang hướng dẫn, tiến độ trung bình, bài nộp chờ duyệt và từng nhóm kèm hoạt động gần nhất. Logic: useMentorDashboard.

const progressTone = (v) => (v >= 70 ? "emerald" : v >= 30 ? "blue" : "amber");

export default function MentorDashboardPage() {
  const p = useMentorDashboard();

  return (
    <AdminPage guide={GUIDES.mentorDashboard}
      tone="amber"
      icon={<LayoutDashboard size={22} />}
      title="Bảng điều khiển"
      description="Theo dõi tiến độ các nhóm bạn đang hướng dẫn."
      actions={
        <button type="button" onClick={p.goToMyGroups} className="btn-outline px-4 py-2 text-sm">
          <UsersRound size={15} /> Tất cả nhóm
        </button>
      }
    >
      <DashboardTodos role="mentor" />
      <UpcomingSchedule to="/mentor/project-schedule" showGroup />
      <UpcomingMeetings mentor />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={<UsersRound size={20} />} tone="blue" label="Nhóm đang hướng dẫn" value={p.loading ? "…" : p.stats.totalGroups} />
        <StatCard icon={<TrendingUp size={20} />} tone="emerald" label="Tiến độ trung bình" value={p.loading ? "…" : `${p.stats.avgProgress}%`} />
        <StatCard icon={<ClipboardList size={20} />} tone="violet" label="Bài nộp chờ duyệt" value={p.loading ? "…" : p.stats.pendingReviewCount} />
      </div>

      <Panel tone="amber" title="Nhóm của tôi" icon={<UsersRound size={16} />} padded={false}>
        {p.loading ? (
          <p className="px-5 py-10 text-center text-sm text-ink-faint">Đang tải...</p>
        ) : p.mentoringGroups.length === 0 ? (
          <EmptyBlock icon={<UsersRound size={22} />} title="Bạn chưa hướng dẫn nhóm nào">
            Hãy khám phá các nhóm đang tìm mentor ở mục Khám Phá.
          </EmptyBlock>
        ) : (
          <ul className="divide-y divide-line dark:divide-line">
            {p.mentoringGroups.map((g) => (
              <li key={g.id}>
                <button type="button" onClick={() => p.openGroup(g.id)} className="block w-full px-5 py-4 text-left hover:bg-amber-50/50">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-base font-bold text-ink">{g.name}</p>
                      <p className="truncate text-sm text-ink-faint dark:text-ink-faint">{g.topic}</p>
                    </div>
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-soft dark:text-ink-faint">
                      <Users size={15} /> {g.members}
                    </span>
                    <span className="font-display text-xl font-extrabold text-ink">{g.progress}%</span>
                  </div>
                  <div className="mt-3">
                    <ProgressBar value={g.progress} tone={progressTone(g.progress)} />
                  </div>
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-faint dark:text-ink-faint">
                    <span className="flex items-center gap-1.5">
                      <Clock size={13} /> Cập nhật {g.lastUpdate}
                    </span>
                    <span className="truncate">Gần nhất: {g.recentActivity}</span>
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </AdminPage>
  );
}
