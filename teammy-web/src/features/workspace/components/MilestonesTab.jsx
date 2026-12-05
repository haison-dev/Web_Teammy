import { useState } from "react";
import { AlertTriangle, CalendarClock, ChevronDown, Flag, ListPlus, Pencil, Plus, Trash2, X } from "lucide-react";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY, INPUT_CLASS } from "@/shared/components/Modal";
import { MILESTONE_STATUSES, getMilestoneDisplayStatus, getMilestoneId, getMilestoneOverdueInfo, getMilestoneProgress, isMilestoneItemDone, useMilestones } from "@/features/workspace/hooks/useMilestones";
import { useResolveOverdue } from "@/features/workspace/hooks/useResolveOverdue";
import { EmptyState } from "@/features/workspace/components/WorkspaceBits";
import { formatDate } from "@/features/workspace/utils/workspaceUi";

// Quản lý cột mốc của nhóm. Chỉ trưởng nhóm được thêm, sửa, xóa, gán mục backlog và gia hạn (backend trả 403 với người khác).
// Logic: useMilestones.

const STATUS = {
  planned: { label: "Dự kiến", chip: "bg-sunken text-ink-soft" },
  in_progress: { label: "Đang thực hiện", chip: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" },
  completed: { label: "Hoàn thành", chip: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  slipped: { label: "Trễ hạn", chip: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300" },
  blocked: { label: "Bị chặn", chip: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300" },
};

function MilestoneFormModal({ m }) {
  const editing = Boolean(m.selectedMilestone);
  return (
    <Modal
      open={m.modalOpen}
      onClose={m.closeModal}
      title={editing ? "Sửa cột mốc" : "Thêm cột mốc"}
      footer={
        <>
          <button type="button" onClick={m.closeModal} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={m.save} className={BUTTON_PRIMARY}>
            Lưu
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
          Tên cột mốc
          <input autoFocus className={INPUT_CLASS} value={m.form.name} onChange={(e) => m.setField("name", e.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
          Mô tả
          <textarea rows={3} className={INPUT_CLASS} value={m.form.description} onChange={(e) => m.setField("description", e.target.value)} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
            Hạn
            <input type="date" className={INPUT_CLASS} value={m.form.targetDate} onChange={(e) => m.setField("targetDate", e.target.value)} />
          </label>
          {editing && (
            <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
              Trạng thái
              <select className={INPUT_CLASS} value={m.form.status} onChange={(e) => m.setField("status", e.target.value)}>
                {MILESTONE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS[s]?.label || s}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>
    </Modal>
  );
}

function AssignModal({ m }) {
  const toggle = (value) =>
    m.setAssignBacklogIds(m.assignBacklogIds.includes(value) ? m.assignBacklogIds.filter((id) => id !== value) : [...m.assignBacklogIds, value]);
  return (
    <Modal
      open={m.assignOpen}
      onClose={m.closeAssign}
      title="Gán mục backlog vào cột mốc"
      footer={
        <>
          <button type="button" onClick={m.closeAssign} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={m.assign} disabled={m.assignBacklogIds.length === 0} className={BUTTON_PRIMARY}>
            Gán {m.assignBacklogIds.length > 0 ? `(${m.assignBacklogIds.length})` : ""}
          </button>
        </>
      }
    >
      {m.backlogOptions.length === 0 ? (
        <p className="text-sm text-ink-faint">Không còn mục backlog nào để gán. Hãy thêmục ở tab Backlog.</p>
      ) : (
        <ul className="space-y-1.5">
          {m.backlogOptions.map((opt) => (
            <li key={opt.value}>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm hover:bg-sunken">
                <input type="checkbox" className="h-4 w-4" checked={m.assignBacklogIds.includes(opt.value)} onChange={() => toggle(opt.value)} />
                <span className="font-medium text-ink">{opt.label}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function ResolveOverdueModal({ m, groupId }) {
  const o = m.overdue;
  const target = m.resolveMilestone;
  const r = useResolveOverdue({
    open: Boolean(target), groupId, milestone: target, overdue: o, onMoved: m.afterItemsMoved, onClose: m.closeResolve,
  });
  const destinations = m.milestones.filter((item) => getMilestoneId(item) !== getMilestoneId(target));
  const pending = r.submitting || o.extendLoading;
  return (
    <Modal
      open={Boolean(target)}
      onClose={pending ? undefined : m.closeResolve}
      title={`Xử lý cột mốc quá hạn: ${target?.name || ""}`}
      size="max-w-md"
      footer={
        <>
          <button type="button" onClick={m.closeResolve} disabled={pending} className={BUTTON_SECONDARY}>
            Đóng
          </button>
          <button
            type="button"
            disabled={pending || !r.canSubmit}
            onClick={r.submit}
            className={BUTTON_PRIMARY}
          >
            {pending ? "Đang lưu..." : r.mode === "extend" ? "Gia hạn" : "Chuyển công việc"}
          </button>
        </>
      }
    >
      <fieldset disabled={pending} className="space-y-4">
        <label className="block text-sm font-semibold">
          Cách xử lý
          <select className={INPUT_CLASS} value={r.mode} onChange={(e) => r.setMode(e.target.value)}>
            <option value="extend">Gia hạn</option>
            <option value="move" disabled={r.incompleteCount === 0}>Chuyển công việc chưa hoàn thành</option>
          </select>
        </label>
        {r.mode === "extend" ? (
          <label className="block text-sm font-semibold">
            Hạn mới
            <input type="date" className={INPUT_CLASS} value={o.extendDate || ""} onChange={(e) => o.setExtendDate(e.target.value || null)} />
          </label>
        ) : (
          <>
            <p className="text-sm text-ink-soft">Sẽ chuyển {r.incompleteCount} hạng mục chưa hoàn thành.</p>
            <label className="block text-sm font-semibold">
              Chuyển đến
              <select className={INPUT_CLASS} value={r.destination} onChange={(e) => r.setDestination(e.target.value)}>
                <option value="milestone">Cột mốc có sẵn</option>
                <option value="new">Tạo cột mốc mới</option>
              </select>
            </label>
            {r.destination === "milestone" ? (
              <label className="block text-sm font-semibold">
                Cột mốc đích
                <select className={INPUT_CLASS} value={r.targetMilestoneId || ""} onChange={(e) => r.setTargetMilestoneId(e.target.value)}>
                  <option value="">{destinations.length ? "Chọn cột mốc" : "Chưa có cột mốc khác"}</option>
                  {destinations.map((item) => <option key={getMilestoneId(item)} value={getMilestoneId(item)}>{item.name}</option>)}
                </select>
              </label>
            ) : (
              <>
                <label className="block text-sm font-semibold">
                  Tên cột mốc mới
                  <input className={INPUT_CLASS} value={r.newMilestoneName} onChange={(e) => r.setNewMilestoneName(e.target.value)} />
                </label>
                <label className="block text-sm font-semibold">
                  Hạn cột mốc mới
                  <input type="date" className={INPUT_CLASS} value={r.newMilestoneDate} onChange={(e) => r.setNewMilestoneDate(e.target.value)} />
                </label>
              </>
            )}
          </>
        )}
      </fieldset>
    </Modal>
  );
}

export default function MilestonesTab({ page }) {
  const m = useMilestones({
    groupId: page.groupId,
    readOnly: !page.canManageStructure,
    groupStatus: page.groupStatus,
    includeClosed: page.includeClosed,
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [typed, setTyped] = useState("");
  const canEdit = m.canEdit;

  return (
    <section className="card-raised overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <div className="flex items-center gap-3">
          <span className="icon-tile h-9 w-9 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            <Flag size={18} />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Cột mốc</h2>
            <p className="text-sm text-ink-faint dark:text-ink-faint">
              {m.milestones.length} cột mốc{!canEdit && !page.isReadOnly && " · chỉ trưởng nhóm được chỉnh sửa"}
            </p>
          </div>
        </div>
        {canEdit && (
          <button type="button" onClick={m.openCreate} className="btn-primary px-4 py-2 text-sm">
            <Plus size={16} /> Thêm cột mốc
          </button>
        )}
      </div>

      {m.loading ? (
        <p className="px-6 py-14 text-center text-sm text-ink-faint">Đang tải cột mốc...</p>
      ) : m.milestones.length === 0 ? (
        <EmptyState icon={<Flag size={22} />} title="Chưa có cột mốc">
          {canEdit ? "Tạo cột mốc cho từng giai đoạn của đồ án, rồi gán các mục backlog vào." : "Trưởng nhóm sẽ tạo các cột mốc cho dự án."}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line dark:divide-line">
          {m.milestones.map((item) => {
            const id = getMilestoneId(item);
            const status = STATUS[getMilestoneDisplayStatus(item)] || STATUS.planned;
            const progress = getMilestoneProgress(item);
            const overdue = getMilestoneOverdueInfo(item);
            const expanded = m.expandedMilestoneId === id;
            const items = item.items || [];
            return (
              <li key={id} className="px-4 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-bold text-ink">{item.name}</h3>
                  <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${status.chip}`}>{status.label}</span>
                  {overdue.isOverdue && (
                    <span className="flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                      <AlertTriangle size={12} /> Quá hạn {overdue.overdueDays} ngày
                    </span>
                  )}
                  <span className="ml-auto flex items-center gap-1.5 text-sm font-semibold text-ink-faint">
                    <CalendarClock size={14} /> {formatDate(item.targetDate) || "Chưa đặt hạn"}
                  </span>
                </div>
                {item.description && <p className="mt-1 text-sm leading-6 text-ink-soft dark:text-ink-faint">{item.description}</p>}

                <div className="mt-3 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-sunken">
                    <div className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400" style={{ width: `${Math.min(100, progress.percent)}%` }} />
                  </div>
                  <span className="text-xs font-bold text-ink-soft dark:text-ink-faint">
                    {progress.done}/{progress.total} · {Math.round(progress.percent)}%
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => m.toggleDetails(id)} aria-expanded={expanded} className="btn-outline px-3 py-1 text-xs">
                    <ChevronDown size={14} className={expanded ? "rotate-180" : ""} /> {items.length} mục
                  </button>
                  {canEdit && (
                    <>
                      <button type="button" onClick={() => m.openAssign(item)} className="btn-outline px-3 py-1 text-xs">
                        <ListPlus size={14} /> Gán mục backlog
                      </button>
                      {overdue.isOverdue && (
                        <button type="button" onClick={() => m.openResolve(item)} className="btn-primary px-3 py-1 text-xs">
                          Xử lý quá hạn
                        </button>
                      )}
                      <button type="button" onClick={() => m.openEdit(item)} aria-label="Sửa" className="ml-auto rounded-lg p-1.5 text-ink-faint hover:bg-sunken">
                        <Pencil size={15} />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(item)} aria-label="Xóa" className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950">
                        <Trash2 size={15} />
                      </button>
                    </>
                  )}
                </div>

                {expanded && (
                  <ul className="mt-3 divide-y divide-line rounded-xl border border-line dark:divide-line">
                    {items.length === 0 && <li className="px-3 py-3 text-sm text-ink-faint">Chưa có mục nào.</li>}
                    {items.map((it) => (
                      <li key={it.backlogItemId} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                        <span className={`min-w-0 flex-1 truncate font-medium ${isMilestoneItemDone(it) ? "text-ink-faint line-through" : "text-ink"}`}>{it.title}</span>
                        <span className="rounded-md bg-sunken px-2 py-0.5 text-xs font-bold uppercase text-ink-soft dark:text-ink-faint">{it.columnName || it.status}</span>
                        {canEdit && (
                          <button type="button" onClick={() => m.removeItem(id, it.backlogItemId)} aria-label="Gỡ khỏi cột mốc" className="text-ink-faint hover:text-rose-600">
                            <X size={15} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <MilestoneFormModal m={m} />
      <AssignModal m={m} />
      {canEdit && m.resolveMilestone && <ResolveOverdueModal key={getMilestoneId(m.resolveMilestone)} m={m} groupId={page.groupId} />}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Xóa cột mốc"
        size="max-w-md"
        footer={
          <>
            <button type="button" onClick={() => setDeleteTarget(null)} className={BUTTON_SECONDARY}>
              Hủy
            </button>
            <button
              type="button"
              className="btn-danger px-5 py-2 text-sm"
              onClick={async () => {
                if (await m.remove(deleteTarget, typed)) {
                  setDeleteTarget(null);
                  setTyped("");
                }
              }}
            >
              Xóa
            </button>
          </>
        }
      >
        <p className="text-sm text-ink-soft dark:text-ink-faint">
          Gõ <b>delete</b> để xóa cột mốc &quot;{deleteTarget?.name}&quot;. Các mục backlog vẫn được giữ lại.
        </p>
        <input className={INPUT_CLASS} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="delete" />
      </Modal>
    </section>
  );
}
