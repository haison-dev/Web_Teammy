import { Activity, BookOpen, FileText, GraduationCap, LayoutDashboard, Users, UsersRound, UserCheck } from "lucide-react";
import { useAdminDashboard } from "@/features/dashboard/hooks/useAdminDashboard";
import { AdminPage, EmptyBlock, Panel, ProgressBar, SelectFilter, StatCard } from "@/shared/components/admin/AdminUi";

// Dashboard quản trị viên theo học kỳ: các chỉ số tổng và số liệu theo chuyên ngành. Logic: useAdminDashboard.

const CARD_STYLES = {
  totalUsers: { icon: <Users size={20} />, tone: "blue" },
  activeUsers7d: { icon: <Activity size={20} />, tone: "emerald" },
  totalGroups: { icon: <UsersRound size={20} />, tone: "violet" },
  groupsWithMentor: { icon: <UserCheck size={20} />, tone: "amber" },
  totalTopics: { icon: <BookOpen size={20} />, tone: "blue" },
  openTopics: { icon: <BookOpen size={20} />, tone: "emerald" },
  totalPosts: { icon: <FileText size={20} />, tone: "rose" },
};

function SemesterSelect({ p }) {
  return (
    <SelectFilter
      value={p.selectedSemesterId ?? ""}
      onChange={p.setSelectedSemesterId}
      options={p.semesters.map((s) => ({ value: s.semesterId, label: `${s.season} ${s.year}${s.isActive ? " (đang hoạt động)" : ""}` }))}
      label="Học kỳ"
      className="w-56"
    />
  );
}

export default function AdminDashboardPage() {
  const p = useAdminDashboard();
  const maxStudents = Math.max(1, ...p.majorsData.map((m) => m.studentCount));

  return (
    <AdminPage tone="blue" icon={<LayoutDashboard size={22} />} title="Bảng điều khiển" description="Tổng quan hệ thống theo học kỳ." actions={<SemesterSelect p={p} />}>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {p.cards.map((c) => {
          const s = CARD_STYLES[c.key] || { icon: <Activity size={20} />, tone: "slate" };
          return <StatCard key={c.key} icon={s.icon} tone={s.tone} label={c.title} value={p.loading ? "…" : c.value} />;
        })}
      </div>

      <Panel tone="emerald" title="Sinh viên theo chuyên ngành" icon={<GraduationCap size={16} />} padded={false}>
        {p.majorsData.length === 0 ? (
          <EmptyBlock icon={<GraduationCap size={22} />} title="Chưa có số liệu chuyên ngành" />
        ) : (
          <ul className="divide-y divide-line dark:divide-line">
            {p.majorsData.map((m) => (
              <li key={m.name} className="px-5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold text-ink">{m.name}</p>
                  <p className="text-sm text-ink-faint dark:text-ink-faint">
                    <b className="text-ink">{m.studentCount}</b> sinh viên · <b className="text-amber-700 dark:text-amber-400">{m.studentsWithoutGroup}</b> chưa có nhóm · <b className="text-violet-700 dark:text-violet-400">{m.groupCount}</b> nhóm
                  </p>
                </div>
                <div className="mt-2">
                  <ProgressBar value={(m.studentCount / maxStudents) * 100} tone="emerald" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </AdminPage>
  );
}
