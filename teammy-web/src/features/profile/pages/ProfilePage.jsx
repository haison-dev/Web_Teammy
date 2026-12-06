import Guide from "@/shared/components/ui/Guide";
import { GUIDES } from "@/shared/constants/guides";
import Avatar from "@/shared/components/Avatar";
import { Link } from "react-router-dom";
import { Briefcase, Building2, Clock, ExternalLink, GraduationCap, Hash, Mail, MessageSquare, Phone, Users } from "lucide-react";
import LoadingState from "@/shared/components/LoadingState";
import { useProfilePage, useProfileGroups, useProfilePosts } from "@/features/profile/hooks/useProfilePage";
import { useProfileSettings } from "@/features/profile/hooks/useProfileSettings";
import { useLogoutAll } from "@/features/auth/hooks/useLogoutAll";
import ProfileSettingsForm from "@/features/profile/components/ProfileSettingsForm";
import StaffProfileForm from "@/features/profile/components/StaffProfileForm";
import { useStaffProfileSettings } from "@/features/profile/hooks/useStaffProfileSettings";
import { ROLE_LABELS, formatStaffName } from "@/features/profile/utils/staffProfile";

// Trang hồ sơ: đầu trang (avatar, tên, thông tin liên hệ), bốn tab Tổng quan / Nhóm / Bài viết / Cài đặt.
// Tab Cài đặt chỉ có ở hồ sơ của mình. Giảng viên / cán bộ có bố cục riêng (StaffOverview, StaffProfileForm). Logic: useProfilePage, useProfileGroups, useProfilePosts, useProfileSettings.

const TAB_LABELS = { overview: "Tổng quan", groups: "Nhóm", posts: "Bài viết", settings: "Cài đặt" };


const GROUP_STATUS = {
  recruiting: "Đang tuyển",
  active: "Đang hoạt động",
  pending_close: "Chờ đóng nhóm",
  closed: "Đã đóng",
};

function InfoRow({ icon, label, children }) {
  if (!children) return null;
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 text-ink-faint dark:text-ink-faint">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs font-medium uppercase tracking-wider text-ink-faint dark:text-ink-faint">{label}</dt>
        <dd className="break-words text-[15px] text-ink">{children}</dd>
      </div>
    </div>
  );
}

function SkillTags({ skills }) {
  if (!skills?.length) return <p className="text-sm text-ink-faint dark:text-ink-faint">Chưa khai báo kỹ năng.</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {skills.map((skill) => (
        <li key={skill} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-sm text-brand-700 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-300">
          {skill}
        </li>
      ))}
    </ul>
  );
}

function Empty({ children }) {
  return <p className="card-raised px-6 py-10 text-center text-sm text-ink-faint dark:text-ink-faint">{children}</p>;
}

function Overview({ profile }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <section className="card-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">Thông tin</h2>
        <dl className="mt-2 divide-y divide-line dark:divide-line">
          <InfoRow icon={<Hash size={16} />} label="Mã sinh viên">{profile.studentCode}</InfoRow>
          <InfoRow icon={<Mail size={16} />} label="Email">{profile.email}</InfoRow>
          <InfoRow icon={<Phone size={16} />} label="Điện thoại">{profile.phone}</InfoRow>
          <InfoRow icon={<GraduationCap size={16} />} label="Chuyên ngành">{profile.major}</InfoRow>
          <InfoRow icon={<Briefcase size={16} />} label="Vị trí mong muốn">{profile.desiredPositionName}</InfoRow>
          <InfoRow icon={<ExternalLink size={16} />} label="Portfolio">
            {profile.portfolioUrl && (
              <a href={profile.portfolioUrl} target="_blank" rel="noreferrer" className="text-brand-700 hover:underline dark:text-brand-300">
                {profile.portfolioUrl}
              </a>
            )}
          </InfoRow>
        </dl>
      </section>

      <section className="card-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">
          Kỹ năng <span className="text-sm font-normal text-ink-faint">({profile.skillCount})</span>
        </h2>
        <div className="mt-4">
          <SkillTags skills={profile.skills} />
        </div>
      </section>
    </div>
  );
}

// Tổng quan của giảng viên / cán bộ: thông tin công tác, lĩnh vực chuyên môn, giới thiệu.
function StaffOverview({ profile }) {
  const { staff } = profile;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <section className="card-raised p-6">
        <h2 className="font-display text-lg font-bold text-ink">Thông tin công tác</h2>
        <dl className="mt-2 divide-y divide-line">
          <InfoRow icon={<Building2 size={16} />} label="Khoa / bộ môn">{staff.department}</InfoRow>
          <InfoRow icon={<GraduationCap size={16} />} label="Chuyên ngành phụ trách">{profile.major}</InfoRow>
          <InfoRow icon={<Clock size={16} />} label="Lịch tiếp sinh viên">{staff.officeHours}</InfoRow>
          <InfoRow icon={<Mail size={16} />} label="Email">{profile.email}</InfoRow>
          <InfoRow icon={<Phone size={16} />} label="Điện thoại">{profile.phone}</InfoRow>
          <InfoRow icon={<ExternalLink size={16} />} label="Trang cá nhân">
            {profile.portfolioUrl && (
              <a href={profile.portfolioUrl} target="_blank" rel="noreferrer" className="text-brand-700 hover:underline dark:text-brand-300">
                {profile.portfolioUrl}
              </a>
            )}
          </InfoRow>
        </dl>
      </section>

      <div className="space-y-6">
        <section className="card-raised p-6">
          <h2 className="font-display text-lg font-bold text-ink">Lĩnh vực chuyên môn</h2>
          <div className="mt-4">
            {staff.researchAreas.length ? <SkillTags skills={staff.researchAreas} /> : <p className="text-sm text-ink-faint">Chưa cập nhật.</p>}
          </div>
        </section>
        <section className="card-raised p-6">
          <h2 className="font-display text-lg font-bold text-ink">Giới thiệu</h2>
          <p className="mt-3 whitespace-pre-line text-[15px] leading-7 text-ink-soft">{staff.bio || "Chưa có giới thiệu."}</p>
        </section>
      </div>
    </div>
  );
}

function GroupsTab({ groups, isOwnProfile }) {
  if (!isOwnProfile) return <Empty>Danh sách nhóm chỉ hiển thị trên hồ sơ của chính bạn.</Empty>;
  if (groups.loading) return <LoadingState message="Đang tải nhóm..." />;
  if (!groups.groups.length) return <Empty>Bạn chưa tham gia nhóm nào.</Empty>;
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {groups.groups.map((g) => (
        <li key={g.id} className="card-raised p-5">
          <div className="flex items-start gap-3">
            <span className="icon-tile">
              <Users size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => groups.openGroup(g.id)} className="truncate text-left font-display text-base font-bold text-ink hover:underline">
                {g.name}
              </button>
              <p className="mt-0.5 text-sm text-ink-faint dark:text-ink-faint">
                {GROUP_STATUS[String(g.status).toLowerCase()] || g.status}
                {g.role && ` · ${g.role}`}
              </p>
            </div>
          </div>
          {g.progress > 0 && (
            <div className="mt-4">
              <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
                <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.min(100, g.progress)}%` }} />
              </div>
              <p className="mt-1 text-xs text-ink-faint dark:text-ink-faint">Tiến độ {g.progress}%</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function PostsTab({ posts }) {
  if (posts.loading) return <LoadingState message="Đang tải bài viết..." />;
  if (!posts.posts.length) return <Empty>Chưa có bài viết nào.</Empty>;
  return (
    <ul className="space-y-4">
      {posts.posts.map((post) => (
        <li key={post.id} className="card-raised p-5">
          {post.title && <h3 className="font-display text-base font-bold text-ink">{post.title}</h3>}
          <p className="mt-1 whitespace-pre-line text-[15px] leading-6 text-ink-soft dark:text-ink-faint">{post.description}</p>
          {post.createdAt && <p className="mt-3 text-xs text-ink-faint">{new Date(post.createdAt).toLocaleDateString("vi-VN")}</p>}
        </li>
      ))}
    </ul>
  );
}

export default function ProfilePage() {
  const page = useProfilePage();
  const security = useLogoutAll();
  const groups = useProfileGroups(page.isOwnProfile ? page.profile.userId : null);
  const posts = useProfilePosts(page.profile.userId);
  const settings = useProfileSettings({ profile: page.profile, onUpdate: page.applyUpdate });
  const staffSettings = useStaffProfileSettings({ profile: page.profile, onUpdate: page.applyUpdate, enabled: page.isOwnProfile && page.profile.isStaff });
  if (page.loading) return <LoadingState message="Đang tải hồ sơ..." />;

  const { profile, isOwnProfile, activeTab } = page;
  const { isStaff, staff } = profile;
  // Giảng viên / cán bộ không có nhóm sinh viên và bài giới thiệu bản thân.
  const tabs = isStaff ? (isOwnProfile ? ["overview", "settings"] : ["overview"]) : isOwnProfile ? ["overview", "groups", "posts", "settings"] : ["overview", "posts"];
  const displayName = isStaff ? formatStaffName(profile.name, staff.academicTitle) : profile.name;
  const subtitle = isStaff
    ? [ROLE_LABELS[profile.role], staff.department || profile.major].filter(Boolean).join(" · ")
    : [ROLE_LABELS[profile.role] || profile.role, profile.major].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto max-w-5xl">
      {/* Đầu trang */}
      <header className="card-raised flex flex-wrap items-center gap-6 p-6 sm:p-8">
        <Avatar name={profile.name} url={profile.photoURL} size="xl" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-bold text-ink">{displayName}</h1>
          <p className="mt-1 text-sm text-ink-faint dark:text-ink-faint">{subtitle}</p>
          {!isStaff && profile.desiredPositionName && (
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-ink-soft dark:text-ink-faint">
              <Briefcase size={12} /> {profile.desiredPositionName}
            </span>
          )}
        </div>
        {isOwnProfile && <Guide content={GUIDES.profile} />}
        {!isOwnProfile && (
          <button type="button" onClick={page.messageUser} className="btn-primary px-4 py-2 text-sm">
            <MessageSquare size={16} /> Nhắn tin
          </button>
        )}
      </header>

      {/* Nhắc hoàn thiện hồ sơ */}
      {isOwnProfile && !isStaff && !profile.skillsCompleted && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Hồ sơ chưa hoàn thiện. Hãy chọn vị trí mong muốn và ít nhất 3 kỹ năng ở tab{" "}
          <button type="button" className="font-semibold underline" onClick={() => page.setActiveTab("settings")}>
            Cài đặt
          </button>{" "}
          để được gợi ý nhóm phù hợp.
        </p>
      )}

      {/* Tab */}
      <nav className="mt-6 flex gap-1 overflow-x-auto border-b border-line" aria-label="Các phần của hồ sơ">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => page.setActiveTab(tab)}
            aria-current={activeTab === tab ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeTab === tab
                ? "border-brand-400 text-brand-700 dark:border-brand-400 dark:text-brand-300"
                : "border-transparent text-ink-faint hover:text-ink dark:text-ink-faint"
            }`}
          >
            {TAB_LABELS[tab]}
          </button>
        ))}
      </nav>

      <div className="mt-6">
        {activeTab === "overview" && (isStaff ? <StaffOverview profile={profile} /> : <Overview profile={profile} />)}
        {activeTab === "groups" && isOwnProfile && <GroupsTab groups={groups} isOwnProfile={isOwnProfile} />}
        {activeTab === "posts" && <PostsTab posts={posts} />}
        {activeTab === "settings" && isOwnProfile && (
          <div className="space-y-6">
            {isStaff ? <StaffProfileForm settings={staffSettings} /> : <ProfileSettingsForm settings={settings} />}
            <section className="card-raised flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-ink">Bảo mật tài khoản</h2>
                <p className="mt-1 text-sm text-ink-soft">Đăng xuất tài khoản khỏi mọi trình duyệt và thiết bị, kể cả thiết bị này.</p>
              </div>
              <button type="button" className="btn-outline" onClick={security.logoutAll} disabled={security.pending}>
                Đăng xuất mọi thiết bị
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
