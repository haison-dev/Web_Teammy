import { CalendarClock, GraduationCap, UsersRound } from "lucide-react";
import { useMentorGroups } from "@/features/groups/hooks/useMentorGroups";
import Avatar from "@/shared/components/Avatar";
import { AdminPage, Badge, EmptyBlock, Panel, ProgressBar, SearchInput, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";
import { GUIDES } from "@/shared/constants/guides";

// Các nhóm mentor đang hướng dẫn: thẻ nhóm kèm tiến độ, thành viên, hạn. Logic: useMentorGroups.

const progressTone = (v) => (v >= 60 ? "emerald" : v >= 30 ? "blue" : "amber");

export default function MentorGroupsPage() {
  const p = useMentorGroups();

  return (
    <AdminPage guide={GUIDES.mentorGroups} tone="amber" icon={<UsersRound size={22} />} title="Nhóm của tôi" description="Các nhóm bạn đang hướng dẫn và tiến độ dự án.">
      <Toolbar>
        <SearchInput value={p.searchText} onChange={p.setSearchText} placeholder="Tìm theo tên nhóm, đề tài, chuyên ngành..." />
        <SelectFilter
          value={p.semesterId === "all" ? "" : p.semesterId}
          onChange={(v) => p.setSemesterId(v || "all")}
          options={p.semesterOptions.map((o) => ({ value: o.id, label: o.label }))}
          placeholder="Mọi học kỳ"
        />
      </Toolbar>

      {p.loading ? (
        <p className="py-14 text-center text-sm text-ink-faint">Đang tải nhóm...</p>
      ) : p.groups.length === 0 ? (
        <Panel tone="amber" padded={false}>
          <EmptyBlock icon={<UsersRound size={22} />} title="Chưa có nhóm phù hợp">
            Nhóm bạn nhận hướng dẫn sẽ xuất hiện ở đây.
          </EmptyBlock>
        </Panel>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {p.groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => p.openGroup(g.id)}
              className="card-raised flex flex-col p-5 text-left transition hover:border-amber-400 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="min-w-0 truncate font-display text-lg font-bold text-ink">{g.name}</h3>
                <Badge tone={g.statusTone}>{g.status}</Badge>
              </div>
              <p className="mt-1 line-clamp-1 text-sm font-medium text-violet-700 dark:text-violet-300">{g.topic}</p>
              <p className="mt-2 line-clamp-2 text-sm text-ink-faint dark:text-ink-faint">{g.description}</p>

              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs font-bold text-ink-soft dark:text-ink-faint">
                  <span>Tiến độ</span>
                  <span>{g.progress}%</span>
                </div>
                <ProgressBar value={g.progress} tone={progressTone(g.progress)} />
              </div>

              <div className="mt-4 flex min-h-8 items-center justify-between gap-3">
                <span className="flex -space-x-2">
                  {g.memberAvatars.map((m) => (
                    <Avatar key={m.name} name={m.name} url={m.avatarUrl} size="sm" className="ring-2 ring-surface" />
                  ))}
                </span>
                <span className="text-sm font-semibold text-ink-soft dark:text-ink-faint">
                  {g.members}/{g.maxMembers} thành viên
                </span>
              </div>

              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-faint dark:text-ink-faint">
                <span className="flex items-center gap-1.5">
                  <GraduationCap size={13} /> {g.major}
                </span>
                <span className="flex items-center gap-1.5">
                  <CalendarClock size={13} /> Hạn {g.deadline}
                </span>
                {g.semesterLabel && <span>{g.semesterLabel}</span>}
              </p>
            </button>
          ))}
        </div>
      )}
    </AdminPage>
  );
}
