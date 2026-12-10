import { CalendarPlus, Download, FileUp, Pencil, Plus, Trash2 } from "lucide-react";
import MilestoneFormModal from "@/features/schedule/components/MilestoneFormModal";
import SessionCard from "@/features/schedule/components/SessionCard";
import SessionFormModal from "@/features/schedule/components/SessionFormModal";
import { useScheduleManagement } from "@/features/schedule/hooks/useScheduleManagement";
import { MILESTONE_KINDS, formatDateRange } from "@/features/schedule/utils/scheduleUtils";
import DeliverableOverviewTable from "@/features/deliverables/components/DeliverableOverviewTable";
import RequirementFormModal from "@/features/deliverables/components/RequirementFormModal";
import RequirementSection from "@/features/deliverables/components/RequirementSection";
import { useDeliverableOverview } from "@/features/deliverables/hooks/useDeliverableOverview";
import PageHeader from "@/shared/components/ui/PageHeader";
import Badge from "@/shared/components/ui/Badge";
import Field from "@/shared/components/ui/Field";
import { GUIDES } from "@/shared/constants/guides";

// Moderator quản lý lịch đồ án của học kỳ: mốc, buổi theo ngày hoặc theo phòng, nhóm chưa có buổi, nhập Excel.
// Không có quyền schedule.manage (admin xem chỉ đọc) thì ẩn mọi nút sửa. Logic: useScheduleManagement.
export default function ScheduleManagementPage() {
  const p = useScheduleManagement();
  const d = useDeliverableOverview(p.semesterId);
  const m = p.milestone;

  return (
    <section className="space-y-6">
      <PageHeader
        title="Lịch đồ án"
        description="Mốc review, bảo vệ của học kỳ và buổi của từng nhóm. Đổi giờ hoặc phòng sẽ báo cho nhóm và giảng viên liên quan."
        guide={GUIDES.scheduleManagement}
        actions={p.canEdit && p.semesterId && (
          <button type="button" className="btn-primary" onClick={() => p.openMilestone()}><CalendarPlus size={16} /> Thêm mốc</button>
        )}
      />

      <div className="card-raised flex flex-wrap items-end gap-4 p-5">
        <Field label="Học kỳ" className="min-w-56">
          <select className="field-input" value={p.semesterId ?? ""} onChange={(e) => p.chooseSemester(e.target.value)}>
            {p.semesters.map((s) => (
              <option key={s.semesterId} value={s.semesterId}>{s.season} {s.year}{s.isActive ? " · Đang hoạt động" : ""}</option>
            ))}
          </select>
        </Field>
        {p.milestones.length > 0 && p.section === "schedule" && (
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Mốc">
            {p.milestones.map((item) => (
              <button key={item.milestoneId} type="button" role="tab" aria-selected={item.milestoneId === m?.milestoneId}
                className={item.milestoneId === m?.milestoneId ? "btn-ink" : "btn-outline"} onClick={() => p.chooseMilestone(item.milestoneId)}>
                {item.name} <span className="text-xs opacity-75">({item.sessionCount})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-2" role="tablist" aria-label="Nội dung">
        <button type="button" role="tab" aria-selected={p.section === "schedule"} className={p.section === "schedule" ? "btn-ink" : "btn-outline"} onClick={() => p.setSection("schedule")}>Lịch</button>
        <button type="button" role="tab" aria-selected={p.section === "deliverables"} className={p.section === "deliverables" ? "btn-ink" : "btn-outline"} onClick={() => p.setSection("deliverables")}>Sản phẩm</button>
      </div>

      {p.section === "schedule" && p.error && <p className="text-sm text-rose-700 dark:text-rose-300" role="alert">{p.error}</p>}
      {p.section === "schedule" && p.loading && <p className="text-sm text-ink-soft" role="status">Đang tải lịch…</p>}
      {p.section === "schedule" && !p.loading && !p.error && p.milestones.length === 0 && (
        <p className="text-sm text-ink-soft">Học kỳ chưa có mốc nào.{p.canEdit ? " Bấm Thêm mốc để tạo Review 1, Review 2, Bảo vệ." : ""}</p>
      )}

      {p.section === "deliverables" && (
        <>
          {d.error && <p className="text-sm text-rose-700 dark:text-rose-300" role="alert">{d.error}</p>}
          {d.loading ? <p className="text-sm text-ink-soft" role="status">Đang tải sản phẩm…</p> : <DeliverableOverviewTable rows={d.rows} requirements={d.requirements} />}
        </>
      )}

      {p.section === "schedule" && m && (
        <>
          <div className="card-raised space-y-3 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-ink">{m.name}</h2>
              <Badge tone={MILESTONE_KINDS[m.kind].tone}>{MILESTONE_KINDS[m.kind].label}</Badge>
              <span className="text-sm text-ink-soft">{formatDateRange(m)}</span>
              {p.canEdit && (
                <div className="ml-auto flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => p.openMilestone(m)}><Pencil size={14} /> Sửa mốc</button>
                  <button type="button" className="btn-ghost px-3 py-1.5 text-sm text-rose-600 dark:text-rose-400" onClick={() => p.removeMilestone(m)}><Trash2 size={14} /> Xóa mốc</button>
                </div>
              )}
            </div>
            {m.description && <p className="whitespace-pre-line text-sm text-ink-soft">{m.description}</p>}
            <RequirementSection milestone={m} p={d} />
            {p.canEdit && (
              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                <button type="button" className="btn-primary" disabled={!p.sessionGroups.length} onClick={() => p.openSession()}><Plus size={16} /> Xếp buổi</button>
                <button type="button" className="btn-outline" onClick={p.downloadTemplate} disabled={p.downloadingTemplate}><Download size={16} /> Tải mẫu Excel</button>
                <label className={`btn-outline cursor-pointer ${p.importing ? "pointer-events-none opacity-60" : ""}`}>
                  <FileUp size={16} /> {p.importing ? "Đang nhập…" : "Nhập Excel vào mốc này"}
                  <input className="sr-only" {...p.importInputProps} />
                </label>
              </div>
            )}
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-ink-soft">{p.sessionCount} buổi</p>
                <div className="flex gap-2" role="group" aria-label="Cách xem">
                  <button type="button" className={p.view === "day" ? "btn-ink px-3 py-1.5 text-sm" : "btn-outline px-3 py-1.5 text-sm"} onClick={() => p.setView("day")}>Theo ngày</button>
                  <button type="button" className={p.view === "room" ? "btn-ink px-3 py-1.5 text-sm" : "btn-outline px-3 py-1.5 text-sm"} onClick={() => p.setView("room")}>Theo phòng</button>
                </div>
              </div>
              {p.groupedSessions.length === 0 && <p className="card-raised p-5 text-sm text-ink-soft">Mốc này chưa có buổi nào.</p>}
              {p.groupedSessions.map((bucket) => (
                <div key={bucket.key} className="card-raised p-5">
                  <h3 className="mb-3 font-display text-[15px] font-bold text-ink">{bucket.label} <span className="text-sm font-normal text-ink-faint">· {bucket.items.length} buổi</span></h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {bucket.items.map((session) => (
                      <SessionCard key={session.sessionId} session={session} showMilestone={false}
                        useSchoolTime onEdit={p.canEdit ? (s) => p.openSession(s) : undefined} onDelete={p.canEdit ? p.removeSession : undefined} />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {p.canEdit && (
              <aside className="card-raised h-fit p-5">
                <h3 className="font-display text-[15px] font-bold text-ink">Nhóm chưa có buổi</h3>
                <p className="mt-1 text-xs text-ink-faint">Nhóm chưa đóng của học kỳ chưa được xếp vào {m.name}.</p>
                {p.groupsLoading && <p className="mt-3 text-sm text-ink-soft" role="status">Đang tải danh sách nhóm…</p>}
                {p.groupsError && <p className="mt-3 text-sm text-rose-700 dark:text-rose-300" role="alert">{p.groupsError}</p>}
                {!p.groupsLoading && !p.groupsError && (p.unscheduledGroups.length === 0
                  ? <p className="mt-3 text-sm text-ink-soft">Mọi nhóm đều đã có buổi.</p>
                  : (
                    <ul className="mt-3 max-h-96 space-y-1 overflow-y-auto">
                      {p.unscheduledGroups.map((g) => (
                        <li key={g.groupId} className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-sunken">
                          <span className="truncate text-sm text-ink">{g.name}</span>
                          <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => p.openSession(null, g.groupId)}>Xếp</button>
                        </li>
                      ))}
                    </ul>
                  ))}
              </aside>
            )}
          </div>
        </>
      )}

      {p.milestoneModal && (
        <MilestoneFormModal semesterId={p.semesterId} milestone={p.milestoneModal.milestone} nextOrder={p.milestones.length + 1}
          onClose={p.closeMilestone} onSaved={async () => { p.closeMilestone(); await p.refresh(); }} />
      )}
      {d.modal && (
        <RequirementFormModal milestone={d.modal.milestone} requirement={d.modal.requirement} nextOrder={d.modal.nextOrder}
          onClose={d.closeRequirement} onSaved={d.closeRequirement} />
      )}
      {p.sessionModal && m && (
        <SessionFormModal milestone={m} session={p.sessionModal.session} groupId={p.sessionModal.groupId} groups={p.sessionGroups}
          onClose={p.closeSession} onSaved={async () => { p.closeSession(); await p.refresh(); }} />
      )}
    </section>
  );
}
