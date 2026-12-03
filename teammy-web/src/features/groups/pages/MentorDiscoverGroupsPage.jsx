import { GUIDES } from "@/shared/constants/guides";
import { BookOpen, Compass, GraduationCap, Send, UsersRound } from "lucide-react";
import { useMentorDiscoverGroups } from "@/features/groups/hooks/useMentorGroups";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Avatar from "@/shared/components/Avatar";
import { AdminPage, Badge, EmptyBlock, Field, Panel, ProgressBar, SearchInput, Toolbar } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";

// Mentor tìm nhóm đang tuyển mentor: xem chi tiết nhóm, gửi đề nghị hướng dẫn kèmột đề tài của mình. Logic: useMentorDiscoverGroups.

function GroupDetailModal({ p }) {
  const g = p.selectedGroup;
  return (
    <Modal
      open={Boolean(g)}
      onClose={p.closeGroupDetail}
      title="Chi tiết nhóm"
      size="max-w-xl"
      footer={
        g && (
          <>
            <button type="button" onClick={p.closeGroupDetail} className={BUTTON_SECONDARY}>
              Đóng
            </button>
            {!g.hasMentor && (
              <button
                type="button"
                className={BUTTON_PRIMARY}
                onClick={() => {
                  p.closeGroupDetail();
                  p.openRequest(g);
                }}
              >
                <Send size={15} /> Đề nghị hướng dẫn
              </button>
            )}
          </>
        )
      }
    >
      {g && (
        <div className="space-y-4">
          <h3 className="font-display text-xl font-bold text-ink">{g.name}</h3>
          <p className="text-sm leading-6 text-ink-soft dark:text-ink-faint">{g.description}</p>
          <div className="rounded-xl border border-line p-4">
            <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-300">
              <BookOpen size={13} /> Đề tài
            </p>
            <p className="mt-1 font-semibold text-ink">{g.topic}</p>
            {g.topicDescription && <p className="mt-1 text-sm text-ink-faint dark:text-ink-faint">{g.topicDescription}</p>}
          </div>
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              <UsersRound size={13} /> Thành viên ({g.members}/{g.maxMembers})
            </p>
            {p.loadingGroupMembers ? (
              <p className="text-sm text-ink-faint">Đang tải...</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {p.groupMembers.map((m, i) => (
                  <li key={m.email || m.userId || i} className="flex items-center gap-3">
                    <Avatar name={m.displayName || m.name} url={m.avatarUrl} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink">{m.displayName || m.name}</span>
                      <span className="block truncate text-xs text-ink-faint">{m.email}</span>
                    </span>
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

function RequestModal({ p }) {
  const g = p.requestingGroup;
  return (
    <Modal
      open={Boolean(g)}
      onClose={p.closeRequest}
      title={`Đề nghị hướng dẫn: ${g?.name || ""}`}
      footer={
        <>
          <button type="button" onClick={p.closeRequest} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={p.sendRequest} disabled={!p.canSendRequest || p.sendingRequest} className={BUTTON_PRIMARY}>
            <Send size={15} /> {p.sendingRequest ? "Đang gửi..." : "Gửi đề nghị"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Chọn đề tài của bạn">
          <SearchInput value={p.topicSearch} onChange={p.setTopicSearch} placeholder="Tìm đề tài..." className="mb-2 w-full" />
          {p.ownedTopics.length === 0 ? (
            <p className="text-sm text-ink-faint">Bạn chưa có đề tài đang mở.</p>
          ) : (
            <ul className="max-h-48 space-y-1.5 overflow-y-auto">
              {p.ownedTopics.map((t) => {
                const id = t.topicId || t.id;
                const selected = p.requestTopicId === id;
                return (
                  <li key={id}>
                    <label className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm ${selected ? "border-brand-400 bg-brand-50 dark:bg-brand-500/15" : "border-line hover:bg-sunken"}`}>
                      <input type="radio" name="topic" className="h-4 w-4" checked={selected} onChange={() => p.setRequestTopicId(id)} />
                      <span className="font-medium text-ink">{t.title}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </Field>
        <Field label="Lời nhắn gửi nhóm">
          <textarea rows={4} className={FIELD_CLASS} value={p.requestMessage} onChange={(e) => p.setRequestMessage(e.target.value)} placeholder="Giới thiệu ngắn về bạn và định hướng hướng dẫn..." />
        </Field>
      </div>
    </Modal>
  );
}

export default function MentorDiscoverGroupsPage() {
  const p = useMentorDiscoverGroups();

  return (
    <AdminPage guide={GUIDES.mentorDiscover} tone="blue" icon={<Compass size={22} />} title="Khám phá nhóm" description="Các nhóm đang tìm mentor hướng dẫn.">
      <Toolbar>
        <SearchInput value={p.searchText} onChange={p.setSearchText} placeholder="Tìm theo tên nhóm, đề tài, chuyên ngành..." />
      </Toolbar>

      {p.loading ? (
        <p className="py-14 text-center text-sm text-ink-faint">Đang tải nhóm...</p>
      ) : p.groups.length === 0 ? (
        <Panel tone="blue" padded={false}>
          <EmptyBlock icon={<Compass size={22} />} title="Không có nhóm phù hợp" />
        </Panel>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {p.groups.map((g) => (
            <article key={g.id} className="card-raised flex flex-col p-5">
              <h3 className="truncate font-display text-lg font-bold text-ink">{g.name}</h3>
              <p className="mt-1 line-clamp-1 text-sm font-medium text-violet-700 dark:text-violet-300">{g.topic}</p>
              <p className="mt-2 line-clamp-3 flex-1 text-sm text-ink-faint dark:text-ink-faint">{g.description}</p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="emerald">
                  <GraduationCap size={12} /> {g.expertiseNeeded}
                </Badge>
                {g.skills.map((s) => (
                  <Badge key={s} tone="amber">
                    {s}
                  </Badge>
                ))}
              </div>

              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs font-bold text-ink-soft dark:text-ink-faint">
                  <span>Thành viên</span>
                  <span>
                    {g.members}/{g.maxMembers}
                  </span>
                </div>
                <ProgressBar value={(g.members / g.maxMembers) * 100} tone="blue" className="h-2" />
              </div>

              <div className="mt-4 flex gap-2">
                <button type="button" onClick={() => p.openGroupDetail(g)} className="btn-outline flex-1 px-3 py-2 text-sm">
                  Chi tiết
                </button>
                {g.hasMentor ? (
                  <span className="flex-1 items-center justify-center rounded-lg bg-sunken text-sm font-semibold text-ink-faint">Đã có mentor</span>
                ) : (
                  <button type="button" onClick={() => p.openRequest(g)} className="btn-primary flex-1 px-3 py-2 text-sm">
                    <Send size={14} /> Đề nghị
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <GroupDetailModal p={p} />
      <RequestModal p={p} />
    </AdminPage>
  );
}
