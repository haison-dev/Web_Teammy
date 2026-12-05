import { MAX_ENROLL_BATCH, useEnrollmentPanel } from "@/features/semesters/hooks/useEnrollmentPanel";
import Field from "@/shared/components/ui/Field";

export default function EnrollmentPanel({ semesterId }) {
  const panel = useEnrollmentPanel(semesterId);
  const { candidates, selected, people, saving } = panel;

  return (
    <section className="card-raised space-y-4 p-5">
      <h2 className="font-display text-lg font-bold">Thêm sinh viên đã có tài khoản</h2>
      <form className="flex flex-wrap items-end gap-2" onSubmit={panel.search}>
        <Field label="Tìm theo tên, email hoặc mã sinh viên">
          <input type="search" className="field-input" maxLength={150} value={panel.input} onChange={(event) => panel.setInput(event.target.value)} />
        </Field>
        <button className="btn-outline">Tìm sinh viên</button>
      </form>
      {candidates.isPending && <p role="status" className="text-sm text-ink-soft">Đang tải danh sách…</p>}
      {candidates.isError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Không tải được danh sách sinh viên.</p>}
      {candidates.data?.length === 0 && <p className="text-sm text-ink-soft">Không tìm thấy sinh viên phù hợp.</p>}
      {Boolean(candidates.data?.length) && <ul className="max-h-60 divide-y divide-line overflow-y-auto">
        {candidates.data.map((student) => <li key={student.userId}>
          <label className="flex items-center gap-3 py-2 text-sm">
            <input type="checkbox" checked={Boolean(selected[student.userId])} disabled={saving || (!selected[student.userId] && people.length >= MAX_ENROLL_BATCH)} onChange={() => panel.toggle(student)} />
            <span><strong>{student.displayName}</strong> · {student.studentCode ?? student.email}
              {student.currentSemesterId && <span className="ml-2 text-ink-soft">Kỳ hiện tại {student.currentSemesterSeason} {student.currentSemesterYear}</span>}
            </span>
          </label>
        </li>)}
      </ul>}
      {people.length > 0 && (
        <form className="space-y-3" onSubmit={panel.enroll}>
          <p className="text-sm text-ink-soft">Đã chọn {people.length} sinh viên. Học kỳ này sẽ trở thành kỳ hiện tại của các sinh viên đã chọn.</p>
          <div className="flex flex-wrap gap-2">{people.map((student) => <button key={student.userId} type="button" className="btn-outline"
            disabled={saving} onClick={() => panel.toggle(student)} aria-label={`Bỏ chọn ${student.displayName}`}>{student.displayName} ×</button>)}</div>
          <Field label="Lý do"><textarea className="field-input" rows={2} required maxLength={500} value={panel.reason} onChange={(event) => panel.setReason(event.target.value)} /></Field>
          <button className="btn-primary" disabled={saving || !panel.reason.trim()}>Thêm vào học kỳ</button>
        </form>
      )}
    </section>
  );
}
