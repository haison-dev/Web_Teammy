import { Link } from "react-router-dom";
import { Flame, GraduationCap, Hash, LayoutDashboard, Layers, ListFilter, Megaphone, UserSearch, Users } from "lucide-react";
import { FilterPanel, FilterRow, MajorChips, MajorDot } from "@/shared/components/FilterPanel";

// Hai cột bên của diễn đàn: bộ lọc (trái) và thông tin phụ (phải). Logic: useForum.

const TABS = [
  { key: "groups", label: "Nhóm tuyển thành viên", icon: <Megaphone size={16} />, tone: "blue" },
  { key: "individuals", label: "Sinh viên tìm nhóm", icon: <UserSearch size={16} />, tone: "violet" },
];

const RANK_STYLES = [
  "bg-amber-400 text-amber-950",
  "bg-line-strong text-ink",
  "bg-orange-300 text-orange-950",
];

/** Cột trái: loại bài và chuyên ngành. */
export function ForumFilters({ forum }) {
  const myMajor = forum.majors.find((m) => m.majorId === forum.myMajorId);

  return (
    <div className="space-y-4">
      <FilterPanel title="Loại bài" icon={<ListFilter size={16} />} tone="blue">
        {TABS.map((tab) => (
          <FilterRow
            key={tab.key}
            active={forum.activeTab === tab.key}
            onClick={() => forum.setActiveTab(tab.key)}
            icon={tab.icon}
            tone={tab.tone}
            label={tab.label}
            count={forum.openCounts[tab.key]}
          />
        ))}
      </FilterPanel>

      <FilterPanel title="Chuyên ngành" icon={<GraduationCap size={16} />} tone="emerald">
        <FilterRow
          active={!forum.majorFilter}
          onClick={() => forum.setMajorFilter("")}
          icon={<Layers size={16} />}
          tone="emerald"
          label="Tất cả chuyên ngành"
          count={forum.majorCounts.all}
        />
        {myMajor && (
          <FilterRow
            active={forum.majorFilter === myMajor.majorId}
            onClick={() => forum.setMajorFilter(myMajor.majorId)}
            icon={<MajorDot mine />}
            tone="emerald"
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
              tone="emerald"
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
      <div className="grid grid-cols-2 border-b border-line">
        {TABS.map((tab) => {
          const active = forum.activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => forum.setActiveTab(tab.key)}
              className={`relative pb-3 text-sm font-semibold ${active ? "text-brand-700 dark:text-brand-300" : "text-ink-faint dark:text-ink-faint"}`}
            >
              {tab.label}
              {active && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-brand-500" />}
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
      <FilterPanel title="Nhóm của tôi" icon={<Users size={16} />} tone="amber">
        {group ? (
          <div className="px-2">
            <p className="font-display text-lg font-bold text-ink">{group.name || group.title}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-faint dark:text-ink-faint">
              <Users size={14} />
              {members}
              {capacity ? `/${capacity}` : ""} thành viên
              {forum.userRole === "leader" && <span className="ml-1 rounded-full border border-amber-300 bg-amber-50 px-2 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">Trưởng nhóm</span>}
            </p>
            {capacity > 0 && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken">
                <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(100, (members / capacity) * 100)}%` }} />
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <Link
                to={`/my-group/${forum.membership.groupId}`}
                className="btn-primary flex-1 py-2 text-sm"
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
            <p className="text-sm leading-6 text-ink-soft dark:text-ink-faint">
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

      <FilterPanel title="Kỹ năng được nhắc nhiều" icon={<Flame size={16} />} tone="rose">
        {forum.trendingSkills.length === 0 ? (
          <p className="px-2 text-sm text-ink-faint dark:text-ink-faint">Chưa có dữ liệu.</p>
        ) : (
          <ol>
            {forum.trendingSkills.map(({ skill, count }, i) => (
              <li key={skill}>
                <button
                  type="button"
                  onClick={() => forum.setQuery(skill)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-sunken"
                >
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${RANK_STYLES[i] || "bg-sunken text-ink-faint dark:text-ink-faint"}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 truncate text-[15px] font-semibold text-ink">
                      <Hash size={14} className="text-rose-500" />
                      {skill}
                    </span>
                    <span className="block text-xs text-ink-faint dark:text-ink-faint">{count} bài viết</span>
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
