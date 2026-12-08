import { useState } from "react";
import { ArrowRightCircle, Bug, Layers, Pencil, Plus, Sparkles, Trash2, Wrench } from "lucide-react";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY, INPUT_CLASS } from "@/shared/components/Modal";
import { BACKLOG_CATEGORIES, BACKLOG_PRIORITIES, BACKLOG_STATUSES, BACKLOG_STATUS_LABELS, getBacklogItemId, toBacklogStatus, useBacklog } from "@/features/workspace/hooks/useBacklog";
import { Avatar, DueChip, EmptyState, PriorityBadge } from "@/features/workspace/components/WorkspaceBits";

// Backlog của nhóm (như Jira Backlog): danh sách mục, điểm story, đưa mục vào bảng. Logic: useBacklog.

const CATEGORY = {
  feature: { label: "Tính năng", icon: Sparkles, className: "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" },
  bug: { label: "Lỗi", icon: Bug, className: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300" },
  chore: { label: "Công việc phụ", icon: Wrench, className: "bg-sunken text-ink-soft" },
};

const PRIORITY_LABEL = { low: "Thấp", medium: "Trung bình", high: "Cao" };

function BacklogModal({ b, members }) {
  return (
    <Modal
      open={b.modalOpen}
      onClose={b.closeModal}
      title={b.editingId ? "Sửa mục backlog" : "Thêm mục backlog"}
      footer={
        <>
          <button type="button" onClick={b.closeModal} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={b.submit} className={BUTTON_PRIMARY}>
            Lưu
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
          Tiêu đề
          <input autoFocus className={INPUT_CLASS} value={b.form.title} onChange={(e) => b.setField("title", e.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
          Mô tả
          <textarea rows={3} className={INPUT_CLASS} value={b.form.description} onChange={(e) => b.setField("description", e.target.value)} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
            Loại
            <select className={INPUT_CLASS} value={b.form.category} onChange={(e) => b.setField("category", e.target.value)}>
              {BACKLOG_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY[c]?.label || c}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
            Độ ưu tiên
            <select className={INPUT_CLASS} value={b.form.priority} onChange={(e) => b.setField("priority", e.target.value)}>
              {BACKLOG_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
            Điểm story
            <input type="number" min={0} className={INPUT_CLASS} value={b.form.storyPoints} onChange={(e) => b.setField("storyPoints", e.target.value)} />
          </label>
          <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
            Hạn
            <input type="date" className={INPUT_CLASS} value={b.form.dueDate} onChange={(e) => b.setField("dueDate", e.target.value)} />
          </label>
          <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
            Người phụ trách
            <select className={INPUT_CLASS} value={b.form.ownerUserId} onChange={(e) => b.setField("ownerUserId", e.target.value)}>
              <option value="">Chưa gán</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name || m.email}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
            Trạng thái
            <select className={INPUT_CLASS} value={b.form.status} onChange={(e) => b.setField("status", e.target.value)}>
              {BACKLOG_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {BACKLOG_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </Modal>
  );
}

export default function BacklogTab({ page, readOnly = false }) {
  const { board } = page;
  const b = useBacklog({
    groupId: page.groupId,
    columnMeta: board.columnMeta,
    groupMembers: board.groupMembers,
    onPromoteSuccess: () => board.refetchBoard?.({ showLoading: false }),
    readOnly,
    groupStatus: page.groupStatus,
    includeClosed: page.includeClosed,
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [typed, setTyped] = useState("");

  return (
    <section className="card-raised overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <div className="flex items-center gap-3">
          <span className="icon-tile h-9 w-9 bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300">
            <Layers size={18} />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Backlog</h2>
            <p className="text-sm text-ink-faint dark:text-ink-faint">
              {b.items.length} mục · {b.totalStoryPoints} điểm story
            </p>
          </div>
        </div>
        {!readOnly && !b.isGroupClosed && (
          <button type="button" onClick={b.openCreate} className="btn-primary px-4 py-2 text-sm">
            <Plus size={16} /> Thêm mục
          </button>
        )}
      </div>

      {b.loading ? (
        <p className="px-6 py-14 text-center text-sm text-ink-faint">Đang tải backlog...</p>
      ) : b.items.length === 0 ? (
        <EmptyState icon={<Layers size={22} />} title="Backlog đang trống">
          Ghi lại các ý tưởng và yêu cầu cần làm, sau đó đưa chúng vào bảng công việc khi sẵn sàng.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line dark:divide-line">
          {b.items.map((item) => {
            const id = getBacklogItemId(item);
            const cat = CATEGORY[item.category] || CATEGORY.feature;
            const CatIcon = cat.icon;
            const owner = b.getOwner(item.ownerUserId || item.ownerId);
            const done = b.isItemDone(item);
            return (
              <li key={id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 hover:bg-sunken">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${cat.className}`} title={cat.label}>
                  <CatIcon size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-semibold ${done ? "text-ink-faint line-through" : "text-ink"}`}>{item.title}</p>
                  {item.description && <p className="truncate text-sm text-ink-faint dark:text-ink-faint">{item.description}</p>}
                </div>
                <span className="rounded-full bg-sunken px-2 py-0.5 text-xs font-bold text-ink-soft" title="Điểm story">
                  {item.storyPoints ?? 0}
                </span>
                <PriorityBadge priority={item.priority} showLabel />
                <DueChip dueDate={item.dueDate} isDone={done} />
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                    done
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                      : "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300"
                  }`}
                >
                  {done ? BACKLOG_STATUS_LABELS.completed : BACKLOG_STATUS_LABELS[toBacklogStatus(item.status)]}
                </span>
                {owner ? <Avatar name={owner.name} url={owner.avatarUrl} /> : <span className="h-7 w-7 rounded-full border-2 border-dashed border-line-strong" title="Chưa gán" />}
                {!readOnly && !b.isGroupClosed && (
                  <span className="flex items-center gap-1">
                    {/* Hạng mục đã có công việc trên bảng thì không đưa lần nữa (backend cũng chặn). */}
                    {!done && item.linkedTaskId && (
                      <span className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-ink-faint" title="Hạng mục đã có công việc trên bảng">
                        <ArrowRightCircle size={15} /> Đã trên bảng
                      </span>
                    )}
                    {!done && !item.linkedTaskId && (
                      <button type="button" onClick={() => b.promote(item)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-brand-700 hover:bg-brand-100 dark:text-brand-300 dark:hover:bg-brand-600" title="Đưa vào bảng công việc">
                        <ArrowRightCircle size={15} /> Đưa vào bảng
                      </button>
                    )}
                    {item.linkedTaskId && (
                      <button type="button" onClick={() => b.unlinkTask(item)} className="btn-outline">
                        Gỡ liên kết công việc
                      </button>
                    )}
                    <button type="button" onClick={() => b.openEdit(item)} aria-label="Sửa" className="rounded-lg p-1.5 text-ink-faint hover:bg-sunken">
                      <Pencil size={15} />
                    </button>
                    <button type="button" onClick={() => setDeleteTarget(item)} aria-label="Xóa" className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950">
                      <Trash2 size={15} />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <BacklogModal b={b} members={board.groupMembers || []} />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Xóa mục backlog"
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
                if (await b.deleteItem(deleteTarget, typed)) {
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
          Gõ <b>delete</b> để xóa &quot;{deleteTarget?.title}&quot;.
        </p>
        <input className={INPUT_CLASS} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="delete" />
      </Modal>
    </section>
  );
}
