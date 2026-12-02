import { useState } from "react";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY, INPUT_CLASS } from "@/shared/components/Modal";
import { useKanbanColumns } from "@/features/workspace/hooks/useKanbanColumns";

// Tạo công việc từ nút "Tạo" trên đầu trang: chọn cột, độ ưu tiên, hạn. Logic tạo task: useKanbanColumns.createQuickTask.

const EMPTY = { title: "", columnId: "", priority: "medium", dueDate: "" };

export default function CreateTaskModal({ open, onClose, page }) {
  const { columns, createQuickTask } = useKanbanColumns({ groupId: page.groupId, board: page.board });
  const [values, setValues] = useState(EMPTY);
  const set = (field, value) => setValues((prev) => ({ ...prev, [field]: value }));
  const columnId = values.columnId || columns[0]?.id || "";

  const close = () => {
    setValues(EMPTY);
    onClose();
  };
  const submit = () => {
    if (!values.title.trim() || !columnId) return;
    createQuickTask(columnId, { title: values.title.trim(), priority: values.priority, dueDate: values.dueDate || null });
    close();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Tạo công việc"
      size="max-w-lg"
      footer={
        <>
          <button type="button" onClick={close} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={submit} disabled={!values.title.trim() || !columnId} className={BUTTON_PRIMARY}>
            Tạo
          </button>
        </>
      }
    >
      {columns.length === 0 ? (
        <p className="text-sm text-ink-faint">Bảng chưa có cột nào. Hãy thêm cột trước khi tạo công việc.</p>
      ) : (
        <div className="space-y-4">
          <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
            Tiêu đề
            <input autoFocus className={INPUT_CLASS} value={values.title} onChange={(e) => set("title", e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
              Cột
              <select className={INPUT_CLASS} value={columnId} onChange={(e) => set("columnId", e.target.value)}>
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.meta?.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
              Độ ưu tiên
              <select className={INPUT_CLASS} value={values.priority} onChange={(e) => set("priority", e.target.value)}>
                <option value="high">Cao</option>
                <option value="medium">Trung bình</option>
                <option value="low">Thấp</option>
              </select>
            </label>
          </div>
          <label className="block text-sm font-semibold text-ink-soft dark:text-ink-faint">
            Hạn hoàn thành
            <input type="date" className={INPUT_CLASS} value={values.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
          </label>
        </div>
      )}
    </Modal>
  );
}
