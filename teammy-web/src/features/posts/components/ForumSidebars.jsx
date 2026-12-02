import { Link } from "react-router-dom";
import { GraduationCap, Hash, LayoutDashboard, Megaphone, UserSearch, Users } from "lucide-react";
import { FilterPanel, FilterRow, MajorChips, MajorDot } from "@/shared/components/FilterPanel";

// Hai cột bên của diễn đàn: bộ lọc (trái) và thông tin phụ (phải). Logic: useForum.

const TABS = [
  { key: "groups", label: "Nhóm tuyển thành viên", icon: <Megaphone size={18} /> },
  { key: "individuals", label: "Sinh viên tìm nhóm", icon: <UserSearch size={18} /> },
];


/** Cột trái: loại bài và chuyên ngành. */
export function ForumFilters({ forum }) {
  const myMajor = forum.majors.find((m) => m.majorId === forum.myMajorId);

  return (
    <div className="space-y-4">
      <FilterPanel title="Loại bài">
        {TABS.map((tab) => (
          <FilterRow
            key={tab.key}
            active={forum.activeTab === tab.key}
            onClick={() => forum.setActiveTab(tab.key)}
            icon={tab.icon}
            label={tab.label}
            count={forum.openCounts[tab.key]}
          />
        ))}
      </FilterPanel>

      <FilterPanel title="Chuyên ngành">
        <FilterRow
          active={!forum.majorFilter}
          onClick={() => forum.setMajorFilter("")}
          icon={<GraduationCap size={18} />}
          label="Tất cả chuyên ngành"
          count={forum.majorCounts.all}
        />
        {myMajor && (
          <FilterRow
            active={forum.majorFilter === myMajor.majorId}
            onClick={() => forum.setMajorFilter(myMajor.majorId)}
            icon={<MajorDot mine />}
            label={`${myMajor.majorName} (của tôi)`}
            count={forum.majorCounts[myMajor.majorId] || 0}
          />
        )}
        {forum.majors
          .filter((m) => m.majorId !== forum.myMajorId)
          .map((m) => (
            <FilterRow
              key={m.majorId}
              active={forum.majorFilter === m.majorId}
              onClick={() => forum.setMajorFilter(m.majorId)}
              icon={<MajorDot />}
              label={m.majorName}
              count={forum.majorCounts[m.majorId] || 0}
            />
          ))}
      </FilterPanel>
    </div>
  );
}

/** Thanh lọc gọn cho màn hình hẹp (thay cho cột trái). */
export function ForumFiltersCompact({ forum }) {
  return (
    <div className="space-y-3 lg:hidden">
      <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800">
        {TABS.map((tab) => {
          const active = forum.activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => forum.setActiveTab(tab.key)}
              className={`relative pb-3 text-sm font-semibold ${active ? "text-slate-900 dark:text-white" : "text-slate-400 dark:text-slate-500"}`}
            >
              {tab.label}
              {active && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-slate-900 dark:bg-white" />}
            </button>
          );
        })}
      </div>
      <MajorChips majors={forum.majors} value={forum.majorFilter} onChange={forum.setMajorFilter} />
    </div>
  );
}

/** Cột phải: nhóm của tôi và kỹ năng được nhắc nhiều. */
export function ForumAside({ forum }) {
  const group = forum.myGroupDetails;
  const members = group?.currentMembers ?? group?.members?.length ?? 0;
  const capacity = group?.maxMembers || group?.capacity || 0;

  return (
    <div className="space-y-4">
      <FilterPanel title="Nhóm của tôi">
        {group ? (
          <div className="px-2">
            <p className="font-semibold text-slate-900 dark:text-slate-100">{group.name || group.title}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
              <Users size={14} />
              {members}
              {capacity ? `/${capacity}` : ""} thành viên
              {forum.userRole === "leader" && <span className="ml-1 rounded-full border border-slate-300 px-2 text-xs dark:border-slate-700">Trưởng nhóm</span>}
            </p>
            {capacity > 0 && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full rounded-full bg-slate-900 dark:bg-white" style={{ width: `${Math.min(100, (members / capacity) * 100)}%` }} />
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <Link
                to={`/my-group/${forum.membership.groupId}`}
                className="flex-1 rounded-full border border-slate-300 py-1.5 text-center text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Xem nhóm
              </Link>
              <Link
                to={`/my-group/${forum.membership.groupId}/workspace`}
                aria-label="Không gian làm việc"
                className="btn-outline flex items-center justify-center px-3"
              >
                <LayoutDashboard size={16} />
              </Link>
            </div>
          </div>
        ) : (
          <div className="px-2">
            <p className="text-sm leading-6 text-slate-600 dark:text-slate-400">
              Bạn chưa có nhóm. Ứng tuyển vào một bài tuyển hoặc đăng bài giới thiệu để các nhóm tìm thấy bạn.
            </p>
            <Link
              to="/my-group"
              className="btn-outline mt-3 inline-block px-4 py-1.5 text-sm"
            >
              Đến trang Nhóm
            </Link>
          </div>
        )}
      </FilterPanel>

      <FilterPanel title="Kỹ năng được nhắc nhiều">
        {forum.trendingSkills.length === 0 ? (
          <p className="px-2 text-sm text-slate-500 dark:text-slate-400">Chưa có dữ liệu.</p>
        ) : (
          <ol>
            {forum.trendingSkills.map(({ skill, count }, i) => (
              <li key={skill}>
                <button
                  type="button"
                  onClick={() => forum.setQuery(skill)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <span className="w-5 text-sm text-slate-400 dark:text-slate-500">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 truncate text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                      <Hash size={14} className="text-slate-400" />
                      {skill}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{count} bài viết</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </FilterPanel>
    </div>
  );
}
