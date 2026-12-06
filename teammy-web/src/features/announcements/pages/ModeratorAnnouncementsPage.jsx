import { BellRing, BookX, ChevronLeft, ChevronRight, GraduationCap, RotateCcw, Send, UserMinus, UserX } from "lucide-react";
import { RECIPIENT_TYPES, useModeratorAnnouncements } from "@/features/announcements/hooks/useModeratorAnnouncements";
import Avatar from "@/shared/components/Avatar";
import { AdminPage, Badge, EmptyBlock, Field, Panel, SelectFilter } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import { GUIDES } from "@/shared/constants/guides";

// Gửi thông báo nhắc nhở (điều phối viên) tới nhóm chưa có đề tài, nhóm thiếu thành viên hoặc sinh viên chưa có nhóm. Logic: useModeratorAnnouncements.

const TYPE_META = {
  students: { label: "Thông báo chung", icon: <GraduationCap size={18} />, tone: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300", ring: "border border-blue-500 bg-blue-50 dark:bg-blue-950/30" },
  withoutTopic: { label: "Nhóm chưa có đề tài", icon: <BookX size={18} />, tone: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300", ring: "border border-amber-500 bg-amber-50 dark:bg-amber-950/30" },
  withoutMembers: { label: "Nhóm thiếu thành viên", icon: <UserMinus size={18} />, tone: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300", ring: "border border-violet-500 bg-violet-50 dark:bg-violet-950/30" },
  withoutGroups: { label: "Sinh viên chưa có nhóm", icon: <UserX size={18} />, tone: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300", ring: "border border-rose-500 bg-rose-50 dark:bg-rose-950/30" },
};

export default function ModeratorAnnouncementsPage() {
  const p = useModeratorAnnouncements();

  return (
    <AdminPage guide={GUIDES.moderatorAnnouncements}
      tone="rose"
      icon={<BellRing size={22} />}
      title={p.isGeneral ? "Thông báo chung" : "Thông báo nhắc nhở"}
      description={[p.semesterLabel, p.majorLabel].filter(Boolean).join(" · ")}
      actions={
        <>
          <SelectFilter
            value={p.selectedSemesterId ?? ""}
            onChange={p.setSelectedSemesterId}
            options={p.semesters.map((s) => ({ value: s.semesterId, label: `${s.season} ${s.year}${s.isActive ? " (đang hoạt động)" : ""}` }))}
            label="Học kỳ"
            className="w-56"
          />
          {p.isGeneral && (
            <SelectFilter
              value={p.studentMajorId}
              onChange={p.setStudentMajorId}
              options={p.majors.map((major) => ({ value: major.majorId, label: major.majorName }))}
              placeholder="Tất cả chuyên ngành"
              label="Chuyên ngành"
              className="w-56"
            />
          )}
        </>
      }
    >
      {/* Loại người nhận */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {RECIPIENT_TYPES.map((type) => {
          const meta = TYPE_META[type];
          const active = p.filterType === type;
          return (
            <button
              key={type}
              type="button"
              onClick={() => p.setFilterType(type)}
              aria-pressed={active}
              className={`flex items-center gap-4 rounded-2xl border-2 p-4 text-left transition-colors ${active ? meta.ring : "border-line bg-surface hover:bg-sunken"}`}
            >
              <span className={`icon-tile h-11 w-11 ${meta.tone}`}>{meta.icon}</span>
              <span>
                {type !== "students" && <span className="block font-display text-2xl font-extrabold text-ink">{p.counts[type]}</span>}
                <span className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">{meta.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* Người nhận */}
        <Panel
          tone="blue"
          title={`Người nhận (${p.selectedCount}/${p.recipientTotal})`}
          icon={<UserX size={16} />}
          padded={false}
          aside={
            <button type="button" onClick={p.allSelected ? p.clearSelection : p.selectAll} disabled={!p.recipientTotal || p.sending} className="text-sm font-semibold text-brand-700 enabled:hover:underline disabled:opacity-40 dark:text-brand-300">
              {p.allSelected ? "Bỏ chọn tất cả" : p.isGeneral ? "Chọn tất cả sinh viên" : "Chọn tất cả"}
            </button>
          }
        >
          {p.loading ? (
            <p className="px-5 py-10 text-center text-sm text-ink-faint">Đang tải...</p>
          ) : p.error ? (
            <div role="alert" className="space-y-3 px-5 py-10 text-center text-sm">
              <p>{p.error}</p>
              <button type="button" className="btn-outline" onClick={() => p.retry()}>Thử lại</button>
            </div>
          ) : !p.selectedSemesterId ? (
            <EmptyBlock icon={<BellRing size={22} />} title="Chưa có học kỳ để chọn" />
          ) : p.recipients.length === 0 ? (
            <EmptyBlock icon={<BellRing size={22} />} title="Không có người nhận">
              {p.isGeneral ? "Không có sinh viên thuộc học kỳ và chuyên ngành đã chọn." : "Không có người nhận phù hợp với loại nhắc nhở trong học kỳ đã chọn."}
            </EmptyBlock>
          ) : (
            <ul className="max-h-[28rem] divide-y divide-line overflow-y-auto dark:divide-line">
              {p.recipients.map((r) => {
                const checked = p.sendToAllStudents || p.selectedIds.includes(r.id);
                return (
                  <li key={r.id}>
                    <label className={`flex cursor-pointer items-center gap-3 px-5 py-3 hover:bg-sunken ${checked ? "bg-brand-50 dark:bg-brand-500/15" : ""}`}>
                      <input type="checkbox" className="h-4 w-4" checked={checked} disabled={p.sendToAllStudents || p.sending} onChange={() => p.toggleSelect(r.id)} />
                      <Avatar name={r.name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{r.name}</span>
                        {r.type === "group" ? (
                          <span className="block text-xs text-ink-faint dark:text-ink-faint">
                            {r.currentMembers}/{r.maxMembers} thành viên
                          </span>
                        ) : p.isGeneral ? (
                          <span className="block truncate text-xs text-ink-faint">{r.email}</span>
                        ) : (
                          <span className="mt-0.5 flex flex-wrap gap-1">
                            {r.primaryRole && <Badge tone="blue">{r.primaryRole}</Badge>}
                            {r.skillTags.slice(0, 3).map((t) => (
                              <Badge key={t} tone="emerald">
                                {t}
                              </Badge>
                            ))}
                          </span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          {p.isGeneral && p.recipientPages > 1 && (
            <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3 text-sm">
              <button type="button" onClick={() => p.setRecipientPage(p.recipientPage - 1)} disabled={p.recipientPage <= 1 || p.sending} className="btn-icon size-8" aria-label="Trang trước">
                <ChevronLeft size={16} />
              </button>
              <span>{p.recipientPage} / {p.recipientPages}</span>
              <button type="button" onClick={() => p.setRecipientPage(p.recipientPage + 1)} disabled={p.recipientPage >= p.recipientPages || p.sending} className="btn-icon size-8" aria-label="Trang sau">
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </Panel>

        {/* Nội dung */}
        <Panel
          tone="rose"
          title="Nội dung thông báo"
          icon={<Send size={16} />}
          aside={!p.isGeneral && (
            <button type="button" onClick={p.resetTemplate} disabled={!p.isDirty} className="flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-brand-700 disabled:opacity-40 dark:text-ink-faint">
              <RotateCcw size={14} /> Dùng lại mẫu
            </button>
          )}
        >
          <div className="space-y-4">
            <Field label="Tiêu đề">
              <input className={FIELD_CLASS} value={p.title} onChange={(e) => p.setTitle(e.target.value)} />
            </Field>
            <Field label="Nội dung">
              <textarea rows={10} className={FIELD_CLASS} value={p.message} onChange={(e) => p.setMessage(e.target.value)} />
            </Field>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-ink-faint dark:text-ink-faint">{p.selectedCount === 0 ? "Chọn ít nhất một người nhận." : `Sẽ gửi tới ${p.selectedCount} người nhận.`}</p>
              <button type="button" onClick={p.send} disabled={!p.canSend} className="btn-primary px-5 py-2 text-sm">
                <Send size={15} /> {p.sending ? "Đang gửi..." : "Gửi thông báo"}
              </button>
            </div>
          </div>
        </Panel>
      </div>
    </AdminPage>
  );
}
