import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { semesterKeys, semesterQueries } from "@/features/semesters/api/semesterQueries";
import { groupKeys } from "@/features/groups/api/groupQueries";
import Field from "@/shared/components/ui/Field";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

export default function EnrollmentPanel({ semesterId }) {
  const client = useQueryClient();
  const [input, setInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState({});
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const candidates = useQuery(semesterQueries.candidates(semesterId, keyword));
  const people = Object.values(selected);
  const toggle = (student) => setSelected((previous) => {
    const next = { ...previous };
    if (next[student.userId]) delete next[student.userId];
    else next[student.userId] = student;
    return next;
  });
  const enroll = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await semesterApi.enrollStudents(semesterId, { userIds: people.map((student) => student.userId), reason });
      await Promise.all([semesterKeys.all(), groupKeys.lists()].map((queryKey) => client.invalidateQueries({ queryKey })));
      setSelected({});
      setReason("");
      notify.success(`Đã thêm ${data} sinh viên vào học kỳ.`);
    } catch (error) {
      notifyError(error, "Không thể thêm sinh viên.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card-raised space-y-4 p-5">
      <h2 className="font-display text-lg font-bold">Thêm sinh viên đã có tài khoản</h2>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setKeyword(input.trim()); }}>
        <Field label="Tìm theo tên, email hoặc mã sinh viên">
          <input type="search" className="field-input" maxLength={150} value={input} onChange={(event) => setInput(event.target.value)} />
        </Field>
        <button className="btn-outline">Tìm sinh viên</button>
      </form>
      {candidates.isPending && <p role="status" className="text-sm text-ink-soft">Đang tải danh sách…</p>}
      {candidates.isError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Không tải được danh sách sinh viên.</p>}
      {candidates.data?.length === 0 && <p className="text-sm text-ink-soft">Không tìm thấy sinh viên phù hợp.</p>}
      {Boolean(candidates.data?.length) && <ul className="max-h-60 divide-y divide-line overflow-y-auto">
        {candidates.data.map((student) => <li key={student.userId}>
          <label className="flex items-center gap-3 py-2 text-sm">
            <input type="checkbox" checked={Boolean(selected[student.userId])} disabled={saving || (!selected[student.userId] && people.length >= 100)} onChange={() => toggle(student)} />
            <span><strong>{student.displayName}</strong> · {student.studentCode ?? student.email}
              {student.currentSemesterId && <span className="ml-2 text-ink-soft">Kỳ hiện tại {student.currentSemesterSeason} {student.currentSemesterYear}</span>}
            </span>
          </label>
        </li>)}
      </ul>}
      {people.length > 0 && (
        <form className="space-y-3" onSubmit={enroll}>
          <p className="text-sm text-ink-soft">Đã chọn {people.length} sinh viên. Học kỳ này sẽ trở thành kỳ hiện tại của các sinh viên đã chọn.</p>
          <div className="flex flex-wrap gap-2">{people.map((student) => <button key={student.userId} type="button" className="btn-outline"
            disabled={saving} onClick={() => toggle(student)} aria-label={`Bỏ chọn ${student.displayName}`}>{student.displayName} ×</button>)}</div>
          <Field label="Lý do"><textarea className="field-input" rows={2} required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
          <button className="btn-primary" disabled={saving || !reason.trim()}>Thêm vào học kỳ</button>
        </form>
      )}
    </section>
  );
}
