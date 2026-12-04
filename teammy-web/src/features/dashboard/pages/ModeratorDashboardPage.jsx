import DashboardTodos from "@/features/todos/components/DashboardTodos";
import { Link } from "react-router-dom";
import { AlertCircle, BookOpen, LayoutDashboard, UserMinus, Users, UsersRound } from "lucide-react";
import { GROUP_STATUS_TONE, TOPIC_STATUS_TONE, useModeratorDashboard } from "@/features/dashboard/hooks/useModeratorDashboard";
import { AdminPage, Badge, EmptyBlock, Panel, SelectFilter, StatCard } from "@/shared/components/admin/AdminUi";
import { GUIDES } from "@/shared/constants/guides";

// Dashboard điều phối viên theo học kỳ: chỉ số, 5 nhóm và 5 đề tài gần đây. Logic: useModeratorDashboard.

const CARD_STYLES = {
  totalGroups: { icon: <UsersRound size={20} />, tone: "blue" },
  groupsMissingTopic: { icon: <BookOpen size={20} />, tone: "amber" },
  groupsMissingMember: { icon: <UserMinus size={20} />, tone: "violet" },
  studentsWithoutGroup: { icon: <AlertCircle size={20} />, tone: "rose" },
};

const BADGE_TONE = { success: "emerald", info: "blue", warning: "amber", error: "rose", default: "slate" };
const GROUP_LABEL = { recruiting: "Đang tuyển", active: "Đang làm đồ án", pending_close: "Chờ đóng nhóm", closed: "Đã đóng" };
const TOPIC_LABEL = { open: "Đang mở", closed: "Đã đóng" };

export default function ModeratorDashboardPage() {
  const p = useModeratorDashboard();

  return (
    <AdminPage guide={GUIDES.moderatorDashboard}
      tone="blue"
      icon={<LayoutDashboard size={22} />}
      title="Bảng điều khiển"
      description="Theo dõi nhóm, đề tài và sinh viên chưa có nhóm trong học kỳ."
      actions={
        <SelectFilter
          value={p.selectedSemesterId ?? ""}
          onChange={p.setSelectedSemesterId}
          options={p.semesters.map((s) => ({ value: s.semesterId, label: `${s.season} ${s.year}${s.isActive ? " (đang hoạt động)" : ""}` }))}
          label="Học kỳ"
          className="w-56"
        />
      }
    >
      <DashboardTodos role="moderator" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {p.cards.map((c) => {
          const s = CARD_STYLES[c.key] || { icon: <Users size={20} />, tone: "slate" };
          return <StatCard key={c.key} icon={s.icon} tone={s.tone} label={c.title} value={p.loading ? "…" : c.value} />;
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel
          tone="violet"
          title="Nhóm gần đây"
          icon={<UsersRound size={16} />}
          padded={false}
          aside={
            <Link to="/moderator/group" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
              Xem tất cả
            </Link>
          }
        >
          {p.loadingGroups ? (
            <p className="px-5 py-10 text-center text-sm text-ink-faint">Đang tải...</p>
          ) : p.groups.length === 0 ? (
            <EmptyBlock icon={<UsersRound size={22} />} title="Chưa có nhóm" />
          ) : (
            <ul className="divide-y divide-line dark:divide-line">
              {p.groups.map((g) => (
                <li key={g.id || g.name} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{g.name}</p>
                    <p className="truncate text-sm text-ink-faint dark:text-ink-faint">
                      {g.topic?.title || "Chưa có đề tài"} · {g.mentor?.displayName || "Chưa có mentor"}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-ink-soft dark:text-ink-faint">
                    {g.currentMembers}/{g.maxMembers}
                  </span>
                  <Badge tone={BADGE_TONE[GROUP_STATUS_TONE[g.status]] || "slate"}>{GROUP_LABEL[g.status] || g.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          tone="amber"
          title="Đề tài gần đây"
          icon={<BookOpen size={16} />}
          padded={false}
          aside={
            <Link to="/moderator/topic" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
              Xem tất cả
            </Link>
          }
        >
          {p.loadingTopics ? (
            <p className="px-5 py-10 text-center text-sm text-ink-faint">Đang tải...</p>
          ) : p.topics.length === 0 ? (
            <EmptyBlock icon={<BookOpen size={22} />} title="Chưa có đề tài" />
          ) : (
            <ul className="divide-y divide-line dark:divide-line">
              {p.topics.map((t) => (
                <li key={t.topicId || t.id || t.title} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{t.title}</p>
                    <p className="truncate text-sm text-ink-faint dark:text-ink-faint">
                      {t.majorName || "—"} · {(t.mentors || []).map((m) => m.mentorName).join(", ") || "Chưa có mentor"}
                    </p>
                  </div>
                  <Badge tone={BADGE_TONE[TOPIC_STATUS_TONE[t.status]] || "slate"}>{TOPIC_LABEL[t.status] || t.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </AdminPage>
  );
}
