import EnrollmentPanel from "@/features/semesters/components/EnrollmentPanel";
import { usePermission } from "@/features/auth/hooks/usePermission";
import PageHeader from "@/shared/components/ui/PageHeader";
import Field from "@/shared/components/ui/Field";
import { GUIDES } from "@/shared/constants/guides";
import { useSemesterStudents } from "@/features/semesters/hooks/useSemesterStudents";

// Sinh viên theo học kỳ: moderator nhập danh sách đủ điều kiện, thêm sinh viên đã có tài khoản, cấp lại mật khẩu tạm.
// Không có quyền semesters.students (vd. admin xem chỉ đọc) thì chỉ xem danh sách. Logic: useSemesterStudents.

const PASSWORD_STATUS = {
  ready: "Đã có mật khẩu",
  temporary: "Chờ đổi mật khẩu",
  expired: "Mật khẩu tạm hết hạn",
  not_issued: "Chưa cấp mật khẩu",
};

export default function SemesterStudentsPage() {
  const page = useSemesterStudents();
  const canEdit = usePermission("semesters.students");

  return (
    <section className="space-y-6">
      <PageHeader
        title="Sinh viên theo học kỳ"
        description="Danh sách sinh viên đủ điều kiện làm đồ án trong từng học kỳ và trạng thái tài khoản của họ."
        guide={GUIDES.semesterStudents}
      />
      <div className="card-raised space-y-4 p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Học kỳ">
            <select className="field-input" value={page.semesterId} onChange={(event) => page.chooseSemester(event.target.value)} disabled={page.pending}>
              {!page.semesterId && <option value="">Chọn học kỳ</option>}
              {page.semesterList.map((semester) => (
                <option key={semester.semesterId} value={semester.semesterId}>
                  {semester.season} {semester.year}{semester.isActive ? " · Đang hoạt động" : ""}
                </option>
              ))}
            </select>
          </Field>
          {canEdit && (
            <Field label="Danh sách sinh viên đủ điều kiện" hint="Tệp Excel gồm email, họ tên, mã sinh viên và chuyên ngành. Sinh viên mới phải có chuyên ngành trong danh mục.">
              <input key={page.semesterId} className="field-input" type="file" accept=".xlsx"
                onChange={(event) => page.setFile(event.target.files?.[0] ?? null)} disabled={!page.semesterId || page.pending} />
            </Field>
          )}
        </div>
        {canEdit && (
          <form onSubmit={page.importStudents} className="space-y-4">
            <p className="text-sm text-ink-soft">Tệp kết quả chỉ chứa mật khẩu của tài khoản mới. Gửi riêng cho từng sinh viên rồi xóa tệp.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn-outline" disabled={!page.semesterId || page.pending} onClick={page.downloadTemplate}>Tải mẫu Excel</button>
              <button className="btn-primary" disabled={!page.semesterId || !page.file || page.pending}>{page.pending ? "Đang xử lý…" : "Nhập danh sách"}</button>
            </div>
          </form>
        )}
      </div>

      {canEdit && page.semesterId && <EnrollmentPanel key={page.semesterId} semesterId={page.semesterId} />}
      {page.error && <p className="text-sm text-rose-700 dark:text-rose-300" role="alert">{page.error}</p>}
      {page.loading && <p className="text-sm text-ink-soft" role="status">Đang tải danh sách…</p>}
      {!page.loading && !page.error && page.students.length === 0 && <p className="text-sm text-ink-soft">Chưa có sinh viên trong học kỳ này.</p>}
      {page.students.length > 0 && (
        <div className="card-raised overflow-x-auto">
          <p className="border-b border-line px-4 py-3 text-sm text-ink-soft">{page.students.length} sinh viên</p>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-ink-soft">
              <tr>
                <th scope="col" className="p-4">Sinh viên</th>
                <th scope="col" className="p-4">Mã sinh viên</th>
                <th scope="col" className="p-4">Trạng thái tài khoản</th>
                {canEdit && <th scope="col" className="p-4 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {page.students.map((student) => (
                <tr key={student.userId} className="border-b border-line last:border-0">
                  <td className="p-4"><div className="font-medium text-ink">{student.displayName}</div><div className="text-ink-soft">{student.email}</div></td>
                  <td className="p-4">{student.studentCode || "—"}</td>
                  <td className="p-4">{student.isActive ? PASSWORD_STATUS[student.passwordStatus] : "Đã vô hiệu hóa"}</td>
                  {canEdit && (
                    <td className="p-4 text-right">
                      {student.isActive && student.isCurrent && student.passwordStatus !== "ready" &&
                        <button type="button" className="btn-outline px-3 py-1.5 text-xs" disabled={page.pending} onClick={() => page.reissue(student)}>Cấp lại mật khẩu tạm</button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
