import { BellRing, BookX, RotateCcw, Send, UserMinus, UserX } from "lucide-react";
import { Link } from "react-router-dom";
import { RECIPIENT_TYPES, useModeratorAnnouncements } from "@/features/announcements/hooks/useModeratorAnnouncements";
import Avatar from "@/shared/components/Avatar";
import { AdminPage, Badge, EmptyBlock, Field, Panel, SelectFilter } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import { GUIDES } from "@/shared/constants/guides";

// Gửi thông báo nhắc nhở (điều phối viên) tới nhóm chưa có đề tài, nhóm thiếu thành viên hoặc sinh viên chưa có nhóm. Logic: useModeratorAnnouncements.

const TYPE_META = {
  withoutTopic: { label: "Nhóm chưa có đề tài", icon: <BookX size={18} />, tone: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300", ring: "border border-amber-500 bg-amber-50 dark:bg-amber-950/30" },
  withoutMembers: { label: "Nhóm thiếu thành viên", icon: <UserMinus size={18} />, tone: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300", ring: "border border-violet-500 bg-violet-50 dark:bg-violet-950/30" },
  withoutGroups: { label: "Sinh viên chưa có nhóm", icon: <UserX size={18} />, tone: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300", ring: "border border-rose-500 bg-rose-50 dark:bg-rose-950/30" },
};

export default function ModeratorAnnouncementsPage() {
  const p = useModeratorAnnouncements();
  const allSelected = p.recipients.length > 0 && p.selectedCount === p.recipients.length;

  return (
    <AdminPage guide={GUIDES.moderatorAnnouncements}
      tone="rose"
      icon={<BellRing size={22} />}
      title="Thông báo nhắc nhở"
      description={[p.semesterLabel, p.majorLabel].filter(Boolean).join(" · ")}
      actions={
        <>
          <Link className="btn-outline" to="/moderator/announcements">Thông báo đã nhận</Link>
          <SelectFilter
            value={p.selectedSemesterId ?? ""}
            onChange={p.setSelectedSemesterId}
            options={p.semesters.map((s) => ({ value: s.semesterId, label: `${s.season} ${s.year}${s.isActive ? " (đang hoạt động)" : ""}` }))}
            label="Học kỳ"
            className="w-56"
          />
        </>
      }
    >
      {/* Loại người nhận */}
      <div className="grid gap-4 sm:grid-cols-3">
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
                <span className="block font-display text-2xl font-extrabold text-ink">{p.counts[type]}</span>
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
          title={`Người nhận (${p.selectedCount}/${p.recipients.length})`}
          icon={<UserX size={16} />}
          padded={false}
          aside={
            <button type="button" onClick={allSelected ? p.clearSelection : p.selectAll} className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
              {allSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}
            </button>
          }
        >
          {p.loading ? (
            <p className="px-5 py-10 text-center text-sm text-ink-faint">Đang tải...</p>
          ) : p.recipients.length === 0 ? (
            <EmptyBlock icon={<BellRing size={22} />} title="Không có ai cần nhắc nhở">
              Mọi nhóm và sinh viên trong mục này đã đủ điều kiện.
            </EmptyBlock>
          ) : (
            <ul className="max-h-[28rem] divide-y divide-line overflow-y-auto dark:divide-line">
              {p.recipients.map((r) => {
                const checked = p.selectedIds.includes(r.id);
                return (
                  <li key={r.id}>
                    <label className={`flex cursor-pointer items-center gap-3 px-5 py-3 hover:bg-sunken ${checked ? "bg-brand-50 dark:bg-brand-500/15" : ""}`}>
                      <input type="checkbox" className="h-4 w-4" checked={checked} onChange={() => p.toggleSelect(r.id)} />
                      <Avatar name={r.name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{r.name}</span>
                        {r.type === "group" ? (
                          <span className="block text-xs text-ink-faint dark:text-ink-faint">
                            {r.currentMembers}/{r.maxMembers} thành viên
                          </span>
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
        </Panel>

        {/* Nội dung */}
        <Panel
          tone="rose"
          title="Nội dung thông báo"
          icon={<Send size={16} />}
          aside={
            <button type="button" onClick={p.resetTemplate} disabled={!p.isDirty} className="flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-brand-700 disabled:opacity-40 dark:text-ink-faint">
              <RotateCcw size={14} /> Dùng lại mẫu
            </button>
          }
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
              <button type="button" onClick={p.send} disabled={p.sending || p.selectedCount === 0 || !p.title.trim()} className="btn-primary px-5 py-2 text-sm">
                <Send size={15} /> {p.sending ? "Đang gửi..." : "Gửi thông báo"}
              </button>
            </div>
          </div>
        </Panel>
      </div>
    </AdminPage>
  );
}
