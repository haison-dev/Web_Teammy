import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { userApi } from "@/features/users/api/userApi";
import { userKeys } from "@/features/users/api/userQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { downloadBlob, downloadCredentialFile } from "@/shared/utils/fileUtils";
import { readNamedSheet, writeSheet } from "@/shared/utils/excelUtils";

export const IMPORT_STEPS = ["upload", "review", "result"];

const toImportUser = (row) => ({
  email: row.Email || "",
  displayName: row.DisplayName || "",
  role: row.Role || "",
  majorName: row.MajorName || "",
  gender: row.Gender || "",
  studentCode: row.StudentCode || "",
  gpa: row.GPA === "" || row.GPA == null ? null : row.GPA,
  semesterCode: row.SemesterCode || "",
});

const TEMPLATE_FALLBACK = [
  {
    Email: "alex@example.com",
    DisplayName: "Alice Nguyen",
    Role: "admin",
    MajorName: "Artificial Intelligence",
    Gender: "female",
    StudentCode: "SE150001",
    GPA: "3.2",
    SemesterCode: "FALL2025",
  },
];

/** Ghép kết quả kiểm tra của backend với dữ liệu đọc từ tệp để xem trước. status: "Valid" | "Warning" | "Error". */
const buildPreview = (validationResult, uploadedUsers) =>
  (validationResult?.rows ?? []).map((row, i) => {
    const u = uploadedUsers?.[row.rowNumber ? row.rowNumber - 1 : i] || {};
    const roleRaw = u.role || "student";
    const issues = (row.columns ?? [])
      .filter((col) => !col.isValid && col.errorMessage)
      .map((col) => `${col.column}: ${col.errorMessage}`);
    const hasMessages = Array.isArray(row.messages) && row.messages.length > 0;
    if (hasMessages) issues.push(...row.messages);

    let status = row.isValid ? "Valid" : "Error";
    if (hasMessages) status = "Error";
    else if (issues.length > 0 && row.isValid) status = "Warning";

    return {
      key: i,
      row: row.rowNumber ?? i + 1,
      email: u.email || "",
      displayName: u.displayName || "",
      role: String(roleRaw).charAt(0).toUpperCase() + String(roleRaw).slice(1),
      majorName: u.majorName || "-",
      gender: u.gender || "-",
      studentCode: u.studentCode || "-",
      gpa: u.gpa || "-",
      semesterCode: u.semesterCode || "-",
      status,
      issues,
    };
  });

/**
 * Import người dùng từ Excel theo 3 bước: tải tệp lên (đọc và gửi backend kiểm tra) → xem trước → import.
 * step: 0 | 1 | 2 (xem IMPORT_STEPS).
 */
export const useUserImport = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [preview, setPreview] = useState([]);
  const [originalFile, setOriginalFile] = useState(null);
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [createdCount, setCreatedCount] = useState(0);

  /** Bước 1: đọc tệp, gửi backend kiểm tra rồi chuyển sang xem trước. */
  const uploadFile = async (file) => {
    if (!file) return;
    setValidating(true);
    try {
      if (!/\.xlsx$/i.test(file.name)) {
        notify.error("Tệp không hợp lệ", "Vui lòng chọn tệp .xlsx theo mẫu.");
        return;
      }
      const rows = await readNamedSheet(file, "Users");
      if (!rows) {
        notify.error("Tệp không hợp lệ", "Tệp nhập tài khoản phải có trang tính Users theo mẫu.");
        return;
      }
      const uploadedUsers = rows.map(toImportUser);
      setOriginalFile(file);
      const result = (await userApi.validateImport(uploadedUsers)).data;
      setPreview(buildPreview(result, uploadedUsers));
      notify.success(
        "Tệp đã được xác thực thành công.",
        `${result.summary?.validRows || 0}/${result.summary?.totalRows || 0} valid rows`,
      );
      setStep(1);
    } catch (error) {
      notify.error("Tải file lên thất bại", getErrorMessage(error) || "Vui lòng thử lại.");
    } finally {
      setValidating(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      downloadBlob(await userApi.downloadTemplate(), "UserImportTemplate.xlsx");
      notify.success("Đã tải mẫu xuống");
    } catch {
      writeSheet(TEMPLATE_FALLBACK, "UserImportTemplate.xlsx", "Users");
      notify.info("Mẫu được tạo cục bộ (lỗi API)");
    }
  };

  /** Bước 2: gửi tệp gốc để import. */
  const confirmImport = async () => {
    if (!originalFile) {
      notify.error("Lỗi", "Không tìm thấy file. Vui lòng bắt đầu lại.");
      return;
    }
    setImporting(true);
    try {
      const res = await userApi.importFile(originalFile);
      if (res?.data) {
        setCreatedCount(res.data.createdCount);
        downloadCredentialFile(res.data2nd);
        notify.success("Nhập thành công",
          res.data2nd?.content
            ? `Đã tạo ${res.data.createdCount} tài khoản. Gửi riêng mật khẩu rồi xóa tệp.`
            : "Tệp không có tài khoản mới.");
        setStep(2);
        // Danh sách người dùng và thống kê đổi.
        queryClient.invalidateQueries({ queryKey: userKeys.all() });
        queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      }
    } catch (error) {
      notify.error("Nhập thất bại", getErrorMessage(error) || "Vui lòng thử lại.");
    } finally {
      setImporting(false);
    }
  };

  const count = (status) => preview.filter((row) => row.status === status).length;

  return {
    step,
    setStep,
    preview,
    counts: { valid: count("Valid"), warning: count("Warning"), error: count("Error") },
    validating,
    importing,
    createdCount,
    uploadFile,
    downloadTemplate,
    confirmImport,
    restart: () => {
      setStep(0);
      setPreview([]);
      setOriginalFile(null);
    },
    backToUsers: () => navigate("/admin/users"),
  };
};
