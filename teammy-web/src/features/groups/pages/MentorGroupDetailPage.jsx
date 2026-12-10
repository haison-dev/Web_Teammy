import { ArrowLeft, PackageCheck, BookOpen, CalendarClock, Check, ClipboardList, Crown, GraduationCap, KanbanSquare, LayoutGrid, TrendingUp, Trophy, UserRound, Users, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useMentorGroupDetail } from "@/features/groups/hooks/useMentorGroupDetail";
import ReadOnlyWorkspace from "@/features/workspace/components/ReadOnlyWorkspace";
import GroupDeliverablesPanel from "@/features/deliverables/components/GroupDeliverablesPanel";
import RequestsPanel from "@/features/requests/components/RequestsPanel";
import Avatar from "@/shared/components/Avatar";
import { Badge, DataTable, EmptyBlock, Panel, ProgressBar } from "@/shared/components/admin/AdminUi";
import { GroupStatusBadge } from "@/shared/components/ui/Badge";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import RecentGroupActivity from "@/features/groups/components/RecentGroupActivity";
import MemberPerformancePanel from "@/features/workspace/components/MemberPerformancePanel";
import { GuideButton, GuidePanel } from "@/shared/components/ui/Guide";
import { useGuide } from "@/shared/hooks/useGuide";
import { GUIDES } from "@/shared/constants/guides";

// Chi tiết nhóm của mentor: tổng quan, điểm đóng góp, không gian làm việc (chỉ xem), yêu cầu; duyệt yêu cầu đóng nhóm.
// Logic: useMentorGroupDetail. Tái dùng các thành phần workspace ở chế độ chỉ xem.

const TABS = [
  { key: "overview", label: "Tổng quan", icon: LayoutGrid },
  { key: "contributions", label: "Đánh giá", icon: Trophy },
  { key: "workspace", label: "Không gian làm việc", icon: KanbanSquare },
  { key: "requests", label: "Yêu cầu", icon: ClipboardList },
  { key: "deliverables", label: "Sản phẩm", icon: PackageCheck },
];

const progressTone = (v) => (v >= 60 ? "emerald" : v >= 30 ? "blue" : "amber");

function Overview({ p }) {
  const o = p.overview;
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <Panel tone="blue" title="Giới thiệu nhóm" icon={<LayoutGrid size={16} />}>
          <p className={`whitespace-pre-line leading-7 ${p.descriptionText ? "text-ink-soft dark:text-ink-faint" : "text-ink-faint"}`}>{p.descriptionText || "Nhóm chưa có mô tả."}</p>
          {p.groupSkills.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {p.groupSkills.map((s) => (
                <Badge key={s.token || s} tone="emerald">
                  {s.token || s}
                </Badge>
              ))}
            </div>
          )}
        </Panel>
        <div className="grid gap-6 sm:grid-cols-2">
          <Panel tone="violet" title="Đề tài" icon={<BookOpen size={16} />}>
            <p className="font-display text-lg font-bold text-ink">{o.topicName || "Chưa có đề tài"}</p>
            {o.field && <p className="mt-1 text-sm text-ink-faint">{o.field}</p>}
          </Panel>
          <Panel tone="amber" title="Học kỳ" icon={<CalendarClock size={16} />}>
            <p className="font-display text-lg font-bold text-ink">{o.semester || "—"}</p>
            {o.end && <p className="mt-1 text-sm text-ink-faint">Kết thúc {new Date(o.end).toLocaleDateString("vi-VN")}</p>}
          </Panel>
        </div>
        <Panel tone="amber" title="Hoạt động gần đây" icon={<TrendingUp size={16} />}>
          <RecentGroupActivity groupId={p.groupId} />
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel tone="blue" title="Tiến độ" icon={<TrendingUp size={16} />} aside={<span className="font-display text-2xl font-extrabold text-brand-700 dark:text-brand-300">{Math.round(o.progress)}%</span>}>
          <ProgressBar value={o.progress} tone={progressTone(o.progress)} className="h-3" />
        </Panel>
        <Panel tone="emerald" title="Mentor" icon={<GraduationCap size={16} />}>
          {p.mentors.length === 0 ? (
            <p className="text-sm text-ink-faint">Chưa có mentor.</p>
          ) : (
            <ul className="space-y-3">
              {p.mentors.map((m, i) => (
                <li key={m.email || i} className="flex items-center gap-3">
                  <Avatar name={m.displayName || m.name} url={m.avatarUrl} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">{m.displayName || m.name}</span>
                    <span className="block truncate text-xs text-ink-faint">{m.email}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel tone="amber" title="Thành viên" icon={<Users size={16} />} aside={<Badge tone="amber">{o.memberCount}/{o.maxMembers}</Badge>}>
          <ul className="space-y-3">
            {p.members.map((m) => (
              <li key={m.id || m.email} className="flex items-center gap-3">
                <Avatar name={m.name} url={m.avatarUrl} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
                    {m.name || m.email}
                    {String(m.role).toLowerCase() === "leader" && <Crown size={13} className="shrink-0 text-amber-500" />}
                  </span>
                  <span className="block truncate text-xs text-ink-faint">{m.email}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

function Contributions({ p }) {
  return <MemberPerformancePanel groupId={p.groupId} />;
}

export default function MentorGroupDetailPage() {
  const p = useMentorGroupDetail();
  const guide = useGuide();

  if (p.loading && !p.overview) return <p className="py-20 text-center text-sm text-ink-faint">Đang tải nhóm...</p>;
  if (!p.overview) return <p className="py-20 text-center text-sm text-ink-faint">Không tìm thấy nhóm.</p>;

  const status = String(p.groupStatus || "").toLowerCase();

  return (
    <div className="mx-auto space-y-6">
      <header className="card-raised rounded-3xl bg-gradient-to-br from-amber-50/70 via-surface to-surface p-6 dark:from-amber-950/20">
        <div className="flex items-center justify-between gap-3">
          <Link to="/mentor/my-groups" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
            <ArrowLeft size={15} /> Nhóm của tôi
          </Link>
          <GuideButton guide={guide} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <span className="icon-tile h-14 w-14 bg-amber-500 text-white dark:bg-amber-600">
            <UserRound size={24} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-ink">{p.groupName}</h1>
              <GroupStatusBadge status={status} />
            </div>
            <p className="mt-2 flex flex-wrap gap-2 text-sm font-medium">
              {p.overview.field && (
                <span className="flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  <GraduationCap size={14} /> {p.overview.field}
                </span>
              )}
              <span className="flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                <Users size={14} /> {p.overview.memberCount}/{p.overview.maxMembers} thành viên
              </span>
            </p>
          </div>
        </div>
        <GuidePanel guide={guide} content={GUIDES.mentorGroupDetail} className={guide.open ? "mt-4" : ""} />
      </header>

      {p.canResolveClose && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-300 bg-violet-50 px-5 py-4 dark:border-violet-900 dark:bg-violet-950/30">
          <p className="text-sm font-medium text-violet-900 dark:text-violet-200">Nhóm đã gửi yêu cầu đóng nhóm. Hãy xác nhận hoặc từ chối.</p>
          <span className="flex gap-2">
            <button type="button" onClick={p.rejectClose} disabled={p.closeGroupLoading} className="btn-danger px-4 py-2 text-sm">
              <X size={15} /> Từ chối
            </button>
            <button type="button" onClick={p.confirmClose} disabled={p.closeGroupLoading} className="btn-primary px-4 py-2 text-sm">
              <Check size={15} /> Xác nhận đóng
            </button>
          </span>
        </section>
      )}

      <nav className="flex gap-2 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5" aria-label="Các mụcủa nhóm">
        {TABS.map(({ key, label, icon }) => {
          const Icon = icon;
          const active = p.activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => p.setActiveTab(key)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-[15px] font-semibold ${
                active ? "bg-brand-500 text-white dark:bg-brand-500" : "text-ink-soft hover:bg-sunken dark:text-ink-faint"
              }`}
            >
              <Icon size={16} /> {label}
            </button>
          );
        })}
      </nav>

      {p.activeTab === "overview" && <Overview p={p} />}
      {p.activeTab === "contributions" && <Contributions p={p} />}
      {p.activeTab === "workspace" && <ReadOnlyWorkspace groupId={p.groupId} group={p.groupDetail} board={p.board} tab={p.activeWorkspaceTab} onTabChange={p.setActiveWorkspaceTab} includeClosed />}
      {p.activeTab === "requests" && <RequestsPanel groupId={p.groupId} isMentor={p.isMentor} groupDetail={p.groupDetail} />}
      {p.activeTab === "deliverables" && <GroupDeliverablesPanel groupId={p.groupId} />}
    </div>
  );
}
