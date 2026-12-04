import { GUIDES } from "@/shared/constants/guides";
import { BookOpen, Check, Eye, Inbox, UsersRound, X } from "lucide-react";
import { useMentorInvitations } from "@/features/invitations/hooks/useMentorInvitations";
import Modal from "@/shared/components/Modal";
import Avatar from "@/shared/components/Avatar";
import { AdminPage, Badge, EmptyBlock, Panel, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";

// Lời mời hướng dẫn gửi tới mentor: tab theo trạng thái, lọc, chấp nhận hoặc từ chối, xem chi tiết nhóm. Logic: useMentorInvitations.

const TABS = [
  { key: "all", label: "Tất cả" },
  { key: "pending", label: "Đang chờ", tone: "amber" },
  { key: "accepted", label: "Đã chấp nhận", tone: "emerald" },
  { key: "rejected", label: "Đã từ chối", tone: "rose" },
];

const statusInfo = (status) => {
  const s = String(status || "").toLowerCase();
  if (s === "accepted") return { label: "Đã chấp nhận", tone: "emerald" };
  if (s === "rejected" || s === "declined") return { label: "Đã từ chối", tone: "rose" };
  return { label: "Đang chờ", tone: "amber" };
};

function GroupModal({ p }) {
  const g = p.selectedGroup;
  return (
    <Modal open={p.groupDetailOpen} onClose={p.closeGroupDetail} title="Chi tiết nhóm" size="max-w-xl">
      {g && (
        <div className="space-y-4">
          <h3 className="font-display text-xl font-bold text-ink">{g.name}</h3>
          {g.semesterLabel && <Badge tone="blue">{g.semesterLabel}</Badge>}
          <p className="text-sm leading-6 text-ink-soft dark:text-ink-faint">{g.description || "Không có mô tả."}</p>
          <div className="rounded-xl border border-line p-4">
            <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-300">
              <BookOpen size={13} /> Đề tài
            </p>
            <p className="mt-1 font-semibold text-ink">{g.topic}</p>
            {g.topicDescription && <p className="mt-1 text-sm text-ink-faint">{g.topicDescription}</p>}
            {g.topicSkills?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {g.topicSkills.map((s) => (
                  <Badge key={s} tone="emerald">
                    {s}
                  </Badge>
                ))}
              </div>
            )}
          </div>
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              <UsersRound size={13} /> Thành viên ({g.members}/{g.maxMembers})
            </p>
            {p.loadingGroupMembers || p.loadingGroupDetail ? (
              <p className="text-sm text-ink-faint">Đang tải...</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {p.groupMembers.map((m, i) => (
                  <li key={m.email || m.id || i}>
                    <button type="button" onClick={() => p.openMemberProfile(m)} className="flex w-full items-center gap-3 rounded-lg p-1.5 text-left hover:bg-sunken">
                      <Avatar name={m.displayName || m.name} url={m.avatarUrl} size="sm" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">{m.displayName || m.name}</span>
                        <span className="block truncate text-xs text-ink-faint">{m.email}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function MentorInvitationsPage() {
  const p = useMentorInvitations();

  return (
    <AdminPage guide={GUIDES.mentorInvitePage} tone="rose" icon={<Inbox size={22} />} title="Lời mời hướng dẫn" description="Các nhóm mời bạn làm mentor.">
      {/* Tab trạng thái */}
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => {
          const active = p.activeTab === t.key;
          const count = t.key === "all" ? p.counts.pending + p.counts.accepted + p.counts.rejected : p.counts[t.key];
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => p.setActiveTab(t.key)}
              className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                active ? "border-brand-400 bg-brand-500 text-white dark:border-brand-400 dark:bg-brand-500" : "border-line-strong bg-surface text-ink-soft hover:bg-sunken dark:text-ink-faint"
              }`}
            >
              {t.label}
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${active ? "bg-white/20" : "bg-sunken"}`}>{count}</span>
            </button>
          );
        })}
      </div>

      <Toolbar>
        <SelectFilter
          value={p.filters.semesterId === "all" ? "" : p.filters.semesterId}
          onChange={(v) => p.setFilter("semesterId", v || "all")}
          options={p.semesterOptions.map((o) => ({ value: o.id, label: o.label }))}
          placeholder="Mọi học kỳ"
        />
        <SelectFilter
          value={p.filters.majorId === "all" ? "" : p.filters.majorId}
          onChange={(v) => p.setFilter("majorId", v || "all")}
          options={p.majorOptions.map((o) => ({ value: o.id, label: o.label }))}
          placeholder="Mọi chuyên ngành"
        />
      </Toolbar>

      {p.loading ? (
        <p className="py-14 text-center text-sm text-ink-faint">Đang tải lời mời...</p>
      ) : p.invitations.length === 0 ? (
        <Panel tone="rose" padded={false}>
          <EmptyBlock icon={<Inbox size={22} />} title="Không có lời mời nào" />
        </Panel>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {p.invitations.map((inv) => {
            const id = inv.invitationId || inv.id;
            const st = statusInfo(inv.status);
            const members = p.getInvitationMembers(inv);
            const pending = st.tone === "amber";
            return (
              <article key={id} className="card-raised flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 truncate font-display text-lg font-bold text-ink">{inv.groupName || "Nhóm chưa đặtên"}</h3>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
                <p className="mt-1 text-sm font-medium text-violet-700 dark:text-violet-300">{p.getInvitationTopic(inv)}</p>
                {inv.description && <p className="mt-2 line-clamp-2 text-sm text-ink-faint dark:text-ink-faint">{inv.description}</p>}
                {inv.message && <p className="mt-2 rounded-xl bg-sunken px-3 py-2 text-sm leading-6 text-ink-soft dark:text-ink-faint">{inv.message}</p>}

                <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-faint dark:text-ink-faint">
                  <span className="flex items-center gap-1.5">
                    <UsersRound size={13} /> {members.current}/{members.max} thành viên
                  </span>
                  {p.getInvitationSemester(inv) && <span>{p.getInvitationSemester(inv)}</span>}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => p.openGroupDetail(inv)} className="btn-outline px-3 py-2 text-sm">
                    <Eye size={15} /> Xem nhóm
                  </button>
                  {pending && (
                    <>
                      <button type="button" onClick={() => p.reject(inv)} disabled={p.rejectingId === id} className="btn-danger px-3 py-2 text-sm">
                        <X size={15} /> Từ chối
                      </button>
                      <button type="button" onClick={() => p.accept(inv)} disabled={p.acceptingId === id} className="btn-primary px-4 py-2 text-sm">
                        <Check size={15} /> Chấp nhận
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <GroupModal p={p} />
    </AdminPage>
  );
}
