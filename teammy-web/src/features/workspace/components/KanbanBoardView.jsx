import { useState } from "react";
import { DndContext, DragOverlay, closestCorners, useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CheckCircle2, ChevronLeft, ChevronRight, MessageSquare, Pencil, Plus, Trash2 } from "lucide-react";
import { getTaskCardInfo, useKanbanColumns, useQuickTaskForm } from "@/features/workspace/hooks/useKanbanColumns";
import { AvatarStack, DueChip, EmptyState, PriorityBadge } from "@/features/workspace/components/WorkspaceBits";
import { columnTone, priorityStyle, taskKey } from "@/features/workspace/utils/workspaceUi";
import { confirm } from "@/shared/feedback/feedbackStore";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY, INPUT_CLASS } from "@/shared/components/Modal";

// Bảng kanban kiểu Jira: cột xám có viền màu, thẻ công việc kéo thả được, tạo nhanh ở cuối mỗi cột.
// Logic: useKanbanBoard (kéo thả, CRUD), useKanbanColumns (cột), useColumnForm (thêm cột).

function TaskCard({ task, info, onOpen, overlay = false, locked = false }) {
  const sortable = useSortable({ id: task.id, disabled: overlay || locked });
  const style = overlay ? undefined : { transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition };
  const priority = priorityStyle(task.priority);

  return (
    <article
      ref={overlay ? undefined : sortable.setNodeRef}
      style={style}
      {...(overlay ? {} : sortable.attributes)}
      {...(overlay || locked ? {} : sortable.listeners)}
      onClick={() => onOpen(task)}
      className={`cursor-pointer rounded-xl border border-line bg-surface p-3 shadow-sm transition hover:border-brand-200 hover:shadow-md ${
        priority ? priority.bar : ""
      } ${sortable.isDragging ? "opacity-40" : ""} ${overlay ? "rotate-2 shadow-xl" : ""}`}
    >
      <p className={`text-sm font-semibold leading-snug ${info.isDone ? "text-ink-faint line-through" : "text-ink"}`}>{task.title}</p>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold tracking-wide text-ink-faint">{taskKey(task.id)}</span>
          <DueChip dueDate={task.dueDate} isDone={info.isDone} />
          {info.commentsCount > 0 && (
            <span className="flex items-center gap-1 text-xs font-medium text-ink-faint dark:text-ink-faint">
              <MessageSquare size={12} /> {info.commentsCount}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <PriorityBadge priority={task.priority} />
          <AvatarStack people={task.assignees} max={2} size="h-6 w-6" />
        </div>
      </div>
    </article>
  );
}

function QuickAdd({ column, members, onCreate }) {
  const form = useQuickTaskForm((payload) => onCreate(column.id, payload));

  if (!form.open) {
    return (
      <button
        type="button"
        onClick={form.openForm}
        className="flex w-full items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold text-ink-faint hover:bg-sunken hover:text-ink dark:text-ink-faint"
      >
        <Plus size={16} /> Tạo công việc
      </button>
    );
  }
  return (
    <div className="space-y-2 rounded-xl border border-brand-200 bg-surface p-3 dark:border-brand-400">
      <textarea
        autoFocus
        rows={2}
        value={form.title}
        onChange={(e) => form.setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            form.submit();
          }
          if (e.key === "Escape") form.cancel();
        }}
        placeholder="Bạn cần làm gì?"
        className="w-full resize-none rounded-lg border border-line-strong bg-surface px-2.5 py-2 text-sm outline-none focus:border-brand-400"
      />
      <input type="date" value={form.dueDate} onChange={(e) => form.setDueDate(e.target.value)} className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-sm" />
      {members.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {members.map((m) => {
            const selected = form.assignees.some((a) => (a.id || a) === m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => form.toggleAssignee(m)}
                aria-pressed={selected}
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  selected ? "border-brand-400 bg-brand-500 text-white" : "border border-line-strong text-ink-soft dark:text-ink-faint"
                }`}
              >
                {m.name}
              </button>
            );
          })}
        </div>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={form.submit} className="btn-primary px-3 py-1.5 text-xs">
          Tạo
        </button>
        <button type="button" onClick={form.cancel} className="btn-outline px-3 py-1.5 text-xs">
          Hủy
        </button>
      </div>
    </div>
  );
}

function Column({ column, board, members, readOnly, canManage, onOpen, onMove, onCreate, onEdit }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const tone = columnTone(column.index, column.meta?.isDone);

  const remove = async () => {
    const ok = await confirm({
      title: `Xóa cột "${column.meta?.title}"?`,
      content: "Cácông việc trong cột sẽ bị xóa theo. Hành động này không thể hoàn tác.",
      okText: "Xóa cột",
      cancelText: "Hủy",
      danger: true,
    });
    if (ok) board.deleteColumn(column.id);
  };

  return (
    <section className={`group/col flex w-72 shrink-0 flex-col rounded-2xl bg-sunken ${tone.top}`}>
      <header className="flex items-center gap-2 px-3 pb-2 pt-3">
        <h3 className="flex min-w-0 flex-1 items-center gap-1.5 truncate font-display text-[13px] font-extrabold uppercase tracking-wider text-ink-soft">
          <span className="truncate">{column.meta?.title}</span>
          {column.meta?.isDone && <CheckCircle2 size={14} className="shrink-0 text-emerald-600" aria-label="Cột hoàn thành" />}
        </h3>
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${tone.chip}`}>{column.tasks.length}</span>
        {canManage && (
          <span className="flex opacity-0 transition-opacity focus-within:opacity-100 group-hover/col:opacity-100">
            <button type="button" onClick={() => onEdit(column)} aria-label="Sửa cột" className="rounded p-1 text-ink-faint hover:bg-sunken">
              <Pencil size={15} />
            </button>
            <button type="button" disabled={!column.canMoveLeft} onClick={() => onMove(column.id, "left")} aria-label="Dời cột sang trái" className="rounded p-1 text-ink-faint hover:bg-sunken disabled:opacity-30">
              <ChevronLeft size={15} />
            </button>
            <button type="button" disabled={!column.canMoveRight} onClick={() => onMove(column.id, "right")} aria-label="Dời cột sang phải" className="rounded p-1 text-ink-faint hover:bg-sunken disabled:opacity-30">
              <ChevronRight size={15} />
            </button>
            <button type="button" onClick={remove} aria-label="Xóa cột" className="rounded p-1 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950">
              <Trash2 size={15} />
            </button>
          </span>
        )}
      </header>

      <div ref={setNodeRef} className={`flex min-h-24 flex-1 flex-col gap-2 rounded-xl px-2 pb-2 transition-colors ${isOver ? "bg-brand-100/60 dark:bg-brand-500/15" : ""}`}>
        <SortableContext items={column.tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {column.tasks.map((task) => (
            <TaskCard key={task.id} task={task} info={getTaskCardInfo(task, board.columnMeta)} onOpen={onOpen} locked={readOnly} />
          ))}
        </SortableContext>
        {column.tasks.length === 0 && (
          <p className="rounded-xl border border-dashed border border-line-strong py-6 text-center text-xs text-ink-faint">
            {readOnly ? "Chưa có công việc" : "Kéo công việc vào đây"}
          </p>
        )}
      </div>

      {!readOnly && (
        <div className="px-2 pb-2">
          <QuickAdd column={column} members={members} onCreate={onCreate} />
        </div>
      )}
    </section>
  );
}

function AddColumnModal({ columnForm }) {
  const { form } = columnForm;
  return (
    <Modal
      open={columnForm.open}
      onClose={columnForm.close}
      title="Thêm cột"
      size="max-w-md"
      footer={
        <>
          <button type="button" onClick={columnForm.close} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={columnForm.submit} className={BUTTON_PRIMARY}>
            Thêm cột
          </button>
        </>
      }
    >
      <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
        Tên cột
        <input autoFocus className={INPUT_CLASS} placeholder="Ví dụ: Kiểm thử" {...form.bind("columnName")} />
        {form.errors?.columnName && <span className="mt-1 block text-xs text-rose-600">{form.errors.columnName}</span>}
      </label>
      <label className="mt-4 block text-sm font-semibold text-ink-soft dark:text-ink-faint">
        Vị trí (1–1000)
        <input className={INPUT_CLASS} inputMode="numeric" {...form.bind("position")} />
        {form.errors?.position && <span className="mt-1 block text-xs text-rose-600">{form.errors.position}</span>}
      </label>
    </Modal>
  );
}

function EditColumnModal({ column, columns, onClose, onSave }) {
  const [name, setName] = useState(column?.meta?.title || "");
  const [isDone, setIsDone] = useState(Boolean(column?.meta?.isDone));
  const [saving, setSaving] = useState(false);
  const trimmed = name.trim();
  const duplicate = columns.some((c) => c.id !== column.id && String(c.meta?.title || "").trim().toLowerCase() === trimmed.toLowerCase());
  const error = !trimmed ? "Vui lòng nhập tên cột" : duplicate ? "Tên cột đã tồn tại, hãy chọn tên khác" : "";

  const submit = async () => {
    if (error) return;
    setSaving(true);
    const ok = await onSave(column.id, { columnName: trimmed, isDone, dueDate: column.meta?.dueDate || null });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Sửa cột"
      size="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={submit} disabled={Boolean(error) || saving} className={BUTTON_PRIMARY}>
            {saving ? "Đang lưu..." : "Lưu"}
          </button>
        </>
      }
    >
      <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
        Tên cột
        <input autoFocus className={INPUT_CLASS} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
        {error && <span className="mt-1 block text-xs text-rose-600">{error}</span>}
      </label>
      <label className="mt-4 flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
        <input type="checkbox" className="mt-1 h-4 w-4" checked={isDone} onChange={(e) => setIsDone(e.target.checked)} />
        <span>
          <span className="flex items-center gap-1.5 font-semibold text-ink">
            <CheckCircle2 size={15} className="text-emerald-600" /> Cột hoàn thành
          </span>
          <span className="mt-0.5 block text-ink-faint dark:text-ink-faint">Công việc nằm trong cột này được tính là đã xong trong báo cáo và khi xét quá hạn.</span>
        </span>
      </label>
    </Modal>
  );
}

export default function KanbanBoardView({ page }) {
  const { board, columnForm, sensors } = page;
  const readOnly = page.isReadOnly;
  const canManage = page.canManageStructure;
  const { columns, moveColumn, createQuickTask, updateColumn } = useKanbanColumns({ groupId: page.groupId, board, readOnly, canManageColumns: canManage });
  const [activeTask, setActiveTask] = useState(null);
  const [editing, setEditing] = useState(null);

  if (board.loading && columns.length === 0) {
    return (
      <div className="flex gap-4 overflow-hidden" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-72 w-72 shrink-0 animate-pulse rounded-2xl bg-sunken" />
        ))}
      </div>
    );
  }
  if (columns.length === 0) {
    return (
      <>
        <EmptyState icon={<Plus size={22} />} title="Bảng chưa có cột nào">
          {canManage ? "Thêm cột đầu tiên (ví dụ To Do) để bắt đầu quản lý công việc." : "Bảng chưa có cột. Chỉ trưởng nhóm được thêm cột."}
        </EmptyState>
        {canManage && (
          <div className="mt-4 text-center">
            <button type="button" onClick={columnForm.openForm} className="btn-primary px-4 py-2 text-sm">
              <Plus size={16} /> Thêm cột
            </button>
          </div>
        )}
        {canManage && <AddColumnModal columnForm={columnForm} />}
      </>
    );
  }

  const findTask = (id) => columns.flatMap((c) => c.tasks).find((t) => t.id === id) || null;

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={({ active }) => setActiveTask(findTask(active.id))}
        onDragOver={board.handleDragOver}
        onDragEnd={(event) => {
          setActiveTask(null);
          board.handleDragEnd(event);
        }}
        onDragCancel={() => setActiveTask(null)}
      >
        <div className="-mx-4 flex items-start gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
          {columns.map((column) => (
            <Column
              key={column.id}
              column={column}
              board={board}
              members={board.groupMembers || []}
              readOnly={readOnly}
              canManage={canManage}
              onOpen={board.setSelectedTask}
              onMove={moveColumn}
              onCreate={createQuickTask}
              onEdit={setEditing}
            />
          ))}
          {canManage && (
            <button
              type="button"
              onClick={columnForm.openForm}
              className="flex h-12 w-72 shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong text-sm font-semibold text-ink-faint hover:border-brand-400 hover:text-brand-700 dark:hover:border-brand-400"
            >
              <Plus size={16} /> Thêm cột
            </button>
          )}
        </div>
        <DragOverlay>{activeTask ? <TaskCard task={activeTask} info={getTaskCardInfo(activeTask, board.columnMeta)} onOpen={() => {}} overlay /> : null}</DragOverlay>
      </DndContext>
      {canManage && <AddColumnModal columnForm={columnForm} />}
      {editing && <EditColumnModal key={editing.id} column={editing} columns={columns} onClose={() => setEditing(null)} onSave={updateColumn} />}
    </>
  );
}
