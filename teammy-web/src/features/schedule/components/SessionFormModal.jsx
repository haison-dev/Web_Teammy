import Modal from "@/shared/components/Modal";
import Field, { CharCounter } from "@/shared/components/ui/Field";
import { useSessionForm } from "@/features/schedule/hooks/useSessionForm";
import { formatDateRange } from "@/features/schedule/utils/scheduleUtils";

// Xếp hoặc sửa một buổi trong mốc. Buổi bảo vệ không có phần chọn giảng viên. Logic: useSessionForm.
export default function SessionFormModal({ milestone, session, groupId, groups, onSaved, onClose }) {
  const s = useSessionForm({ milestone, session, groupId, onSaved });
  const { form } = s;
  const { errors } = form;

  return (
    <Modal
      open
      onClose={onClose}
      size="max-w-2xl"
      title={session ? "Sửa buổi" : "Xếp buổi"}
      description={`${milestone.name} · ${formatDateRange(milestone)} · Giờ Việt Nam`}
      footer={
        <>
          <button type="button" className="btn-outline" onClick={onClose}>Hủy</button>
          <button type="submit" form="session-form" className="btn-primary" disabled={s.saving}>{s.saving ? "Đang lưu…" : "Lưu buổi"}</button>
        </>
      }
    >
      <form id="session-form" onSubmit={s.submit} className="space-y-4">
        <Field label="Nhóm" error={errors.groupId}>
          <select className="field-input" {...form.bind("groupId")}>
            <option value="">Chọn nhóm</option>
            {groups.map((g) => <option key={g.groupId} value={g.groupId}>{g.name}</option>)}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Ngày" error={errors.date}>
            <input className="field-input" type="date" min={milestone.startDate} max={milestone.endDate} {...form.bind("date")} />
          </Field>
          <Field label="Bắt đầu" error={errors.startTime}>
            <input className="field-input" type="time" step="1" {...form.bind("startTime")} />
          </Field>
          <Field label="Kết thúc" error={errors.endTime}>
            <input className="field-input" type="time" step="1" {...form.bind("endTime")} />
          </Field>
        </div>
        <Field label="Phòng hoặc địa điểm" error={errors.room}>
          <input className="field-input" placeholder="Ví dụ: P.301" {...form.bind("room")} />
        </Field>

        {s.isReview ? (
          <Field label={`Giảng viên (${form.values.lecturerIds.length} đã chọn)`} error={errors.lecturerIds}
            hint="Nên chọn giảng viên khác với các buổi review trước của nhóm để nhóm nhận góp ý từ nhiều người.">
            <input className="field-input" placeholder="Tìm theo tên giảng viên" value={s.search} onChange={(e) => s.setSearch(e.target.value)} />
            <div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-2xl border border-line p-2">
              {s.lecturersLoading && <p className="p-2 text-sm text-ink-soft">Đang tải danh sách giảng viên…</p>}
              {!s.lecturersLoading && s.lecturers.length === 0 && <p className="p-2 text-sm text-ink-soft">Không có giảng viên phù hợp.</p>}
              {s.lecturers.map((l) => (
                <label key={l.userId} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-sunken">
                  <input type="checkbox" checked={form.values.lecturerIds.includes(l.userId)} onChange={() => s.toggleLecturer(l.userId)} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">{l.displayName}</span>
                    {l.detail && <span className="block truncate text-xs text-ink-faint">{l.detail}</span>}
                  </span>
                </label>
              ))}
            </div>
          </Field>
        ) : (
          <p className="rounded-2xl bg-sunken p-3 text-sm text-ink-soft">
            Có thể để trống cả hai ô giờ khi trường chưa công bố. Buổi bảo vệ không lưu hội đồng chấm.
          </p>
        )}

        <Field label="Ghi chú" error={errors.note} aside={<CharCounter value={form.values.note} max={500} />}>
          <textarea className="field-input min-h-20" {...form.bind("note")} />
        </Field>
      </form>
    </Modal>
  );
}
