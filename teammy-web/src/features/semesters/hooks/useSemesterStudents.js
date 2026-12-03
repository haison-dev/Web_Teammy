import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { semesterKeys, semesterQueries } from "@/features/semesters/api/semesterQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { confirm, notify } from "@/shared/feedback/feedbackStore";
import { downloadBlob } from "@/shared/utils/fileUtils";

export function useSemesterStudents() {
  const [selection, setSelection] = useState("");
  const [file, setFile] = useState(null);
  const [pending, setPending] = useState(false);
  const queryClient = useQueryClient();
  const semesters = useQuery(semesterQueries.list());
  const semesterList = semesters.data ?? [];
  const semesterId = selection || semesterList.find((semester) => semester.isActive)?.semesterId || semesterList[0]?.semesterId || "";
  const students = useQuery(semesterQueries.students(semesterId));

  async function download(request, fallbackName) {
    try {
      downloadBlob(await request(), fallbackName);
      return true;
    } catch (error) {
      notify.error("Không thể hoàn tất", getErrorMessage(error, "Vui lòng thử lại."));
      return false;
    }
  }

  async function downloadCredentials(request, title) {
    setPending(true);
    try {
      if (await download(request, "mat-khau-tam.xlsx")) {
        await queryClient.invalidateQueries({ queryKey: semesterKeys.students(semesterId) });
        notify.success(title, "Gửi riêng mật khẩu cho từng người rồi xóa tệp.");
        return true;
      }
      return false;
    } finally {
      setPending(false);
    }
  }

  function chooseSemester(value) {
    setSelection(value);
    setFile(null);
  }

  async function importStudents(event) {
    event.preventDefault();
    if (!semesterId || !file || pending) return;

    const form = event.currentTarget;
    if (await downloadCredentials(() => semesterApi.importStudents(semesterId, file), "Đã nhập danh sách sinh viên")) {
      setFile(null);
      form.reset();
    }
  }

  async function reissue(student) {
    if (!student.isActive || !student.isCurrent || student.passwordStatus === "ready" || pending) return;
    if (!await confirm({
      title: "Cấp lại mật khẩu tạm",
      content: `Cấp mật khẩu tạm cho ${student.displayName}? Mật khẩu tạm và phiên đang dùng sẽ hết hiệu lực.`,
      okText: "Cấp lại",
    })) return;

    await downloadCredentials(() => semesterApi.reissueTemporaryPassword(semesterId, student.userId), "Đã cấp mật khẩu tạm");
  }

  return {
    semesterList, semesterId, chooseSemester, students: students.data ?? [],
    loading: semesters.isPending || (Boolean(semesterId) && students.isPending),
    error: getErrorMessage(semesters.error || students.error, semesters.error || students.error ? "Không tải được danh sách." : ""),
    file, setFile, pending, importStudents, reissue,
    downloadTemplate: () => download(() => semesterApi.downloadStudentsTemplate(semesterId), "danh-sach-sinh-vien.xlsx"),
  };
}
