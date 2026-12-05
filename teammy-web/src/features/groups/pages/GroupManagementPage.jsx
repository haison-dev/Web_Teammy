import { GUIDES } from "@/shared/constants/guides";
import { BookOpen, Crown, Eye, GraduationCap, UserRound, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useGroupManagement } from "@/features/groups/hooks/useGroupManagement";
import Modal from "@/shared/components/Modal";
import Avatar from "@/shared/components/Avatar";
import { AdminPage, Badge, DataTable, EmptyBlock, Panel, ProgressBar, RowAction, SearchInput, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";

// Quản lý nhóm (điều phối viên): danh sách có lọc, xem chi tiết nhóm. Logic: useGroupManagement.

// Cùng nhãn và màu với GroupStatusBadge ở trang sinh viên, mentor.
const STATUS_TONE = { Recruiting: "emerald", Active: "blue", Closed: "slate", Pending_close: "amber" };
const STATUS_LABEL = { Recruiting: "Đang tuyển", Active: "Đang làm đồ án", Closed: "Đã đóng", Pending_close: "Chờ đóng nhóm" };
const STATUS_OPTIONS = Object.keys(STATUS_LABEL).map((value) => ({ value, label: STATUS_LABEL[value] }));
const NOT_ASSIGNED = "Not Assigned";

const personName = (p) => p?.displayName || p?.fullName || p?.name || p?.mentorName || p?.email || "";

function Person({ person, crown }) {
  const name = personName(person);
  return (
    <li className="flex items-center gap-3">
      <Avatar name={name} url={person.avatarUrl ? person.avatarUrl.replace(/^"+|"+$/g, "").trim() : undefined} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
          {name}
          {crown && <Crown size={13} className="shrink-0 text-amber-500" />}
        </p>
        {person.email && <p className="truncate text-xs text-ink-faint dark:text-ink-faint">{person.email}</p>}
      </div>
    </li>
  );
}

function GroupDetailModal({ p }) {
  const d = p.detail;
  return (
    <Modal open={Boolean(d)} onClose={p.closeDetail} title="Chi tiết nhóm" size="max-w-2xl">
      {d && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-xl font-bold text-ink">{d.name}</h3>
            <Badge tone={STATUS_TONE[d.status.charAt(0) + d.status.slice(1).toLowerCase()] || "slate"}>{STATUS_LABEL[d.status.charAt(0) + d.status.slice(1).toLowerCase()] || d.status}</Badge>
            {d.majorName && <Badge tone="emerald">{d.majorName}</Badge>}
          </div>
          <p className="whitespace-pre-line text-sm leading-6 text-ink-soft dark:text-ink-faint">{d.description}</p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-line p-4">
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                <BookOpen size={13} /> Đề tài
              </p>
              <p className="mt-2 font-semibold text-ink">{d.topic === NOT_ASSIGNED ? "Chưa có đề tài" : d.topic}</p>
            </div>
            <div className="rounded-xl border border-line p-4">
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <GraduationCap size={13} /> Mentor
              </p>
              {d.mentors.length ? (
                <ul className="mt-2 space-y-2">
                  {d.mentors.map((m, i) => (
                    <Person key={m.email || m.userId || i} person={m} />
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-ink-faint">Chưa có mentor</p>
              )}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <UsersRound size={13} /> Thành viên
              </p>
              <span className="text-sm font-semibold text-ink-soft dark:text-ink-faint">
                {d.currentMembers}/{d.maxMembers}
              </span>
            </div>
            <ProgressBar value={(d.currentMembers / d.maxMembers) * 100} tone="amber" className="mb-3 h-2" />
            <ul className="grid gap-3 sm:grid-cols-2">
              {d.leader && <Person person={d.leader} crown />}
              {d.members
                .filter((m) => !d.leader || (m.email || m.userId) !== (d.leader.email || d.leader.userId))
                .map((m, i) => (
                  <Person key={m.email || m.userId || i} person={m} />
                ))}
            </ul>
          </div>

          {d.semester && (
            <p className="text-sm text-ink-faint dark:text-ink-faint">
              Học kỳ {d.semester.season} {d.semester.year}
              {d.daysLeft !== null && (d.daysLeft >= 0 ? ` · còn ${d.daysLeft} ngày` : " · đã kết thúc")}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function GroupManagementPage() {
  const p = useGroupManagement();

  const columns = [
    {
      key: "groupName",
      header: "Nhóm",
      render: (g) => (
        <span className="flex items-center gap-3">
          <span className="icon-tile h-9 w-9 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            <UsersRound size={17} />
          </span>
          <span className="min-w-0">
            <Link to={`/moderator/group/${g.key}/workspace`} onClick={(event) => event.stopPropagation()}
              className="block truncate font-semibold text-ink underline decoration-brand-400 underline-offset-4">{g.groupName}</Link>
            <span className="block truncate text-xs text-ink-faint dark:text-ink-faint">{g.major || "—"}</span>
          </span>
        </span>
      ),
    },
    { key: "topic", header: "Đề tài", render: (g) => (g.topic === NOT_ASSIGNED ? <span className="text-ink-faint">Chưa có</span> : g.topic) },
    { key: "mentor", header: "Mentor", render: (g) => (g.mentor === NOT_ASSIGNED ? <span className="text-ink-faint">Chưa có</span> : <span className="flex items-center gap-1.5"><UserRound size={14} className="text-emerald-600" />{g.mentor}</span>) },
    {
      key: "members",
      header: "Thành viên",
      render: (g) => (
        <span className={`font-semibold ${g.isFull ? "text-emerald-700 dark:text-emerald-400" : "text-ink-soft"}`}>
          {g.members}/{g.capacity}
        </span>
      ),
    },
    { key: "status", header: "Trạng thái", render: (g) => <Badge tone={STATUS_TONE[g.status] || "slate"}>{STATUS_LABEL[g.status] || g.status}</Badge> },
    { key: "actions", header: "", className: "w-16 text-right", render: (g) => <RowAction icon={<Eye size={16} />} label="Xem chi tiết" onClick={() => p.openDetail(g)} /> },
  ];

  return (
    <AdminPage guide={GUIDES.moderateGroups} tone="violet" icon={<UsersRound size={22} />} title="Quản lý nhóm" description="Theo dõi các nhóm, đề tài và mentor trong học kỳ."
      actions={<Link className="btn-outline" to="/moderator/group/monitoring">Giám sát theo kỳ</Link>}>
      <Toolbar>
        <SearchInput value={p.filters.search} onChange={(v) => p.setFilter("search", v)} placeholder="Tìm theo tên nhóm hoặc mentor..." />
        <SelectFilter
          value={p.filters.status === "All Status" ? "" : p.filters.status}
          onChange={(v) => p.setFilter("status", v || "All Status")}
          options={STATUS_OPTIONS}
          placeholder="Mọi trạng thái"
        />
        <SelectFilter
          value={p.filters.major === "All Major" ? "" : p.filters.major}
          onChange={(v) => p.setFilter("major", v || "All Major")}
          options={p.majors.map((m) => ({ value: m.majorName, label: m.majorName }))}
          placeholder="Mọi chuyên ngành"
        />
      </Toolbar>

      <Panel tone="violet" padded={false}>
        <DataTable columns={columns} rows={p.groups} loading={p.loading} onRowClick={p.openDetail} empty={<EmptyBlock icon={<UsersRound size={22} />} title="Không có nhóm phù hợp" />} />
      </Panel>

      <GroupDetailModal p={p} />
    </AdminPage>
  );
}
