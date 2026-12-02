import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { userApi } from "@/features/users/api/userApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { downloadBlob } from "@/shared/utils/fileUtils";
import { readFirstSheet, writeSheet } from "@/shared/utils/excelUtils";

export const IMPORT_STEPS = ["upload", "review", "result"];

const toImportUser = (row) => ({
  email: row.Email || "",
  displayName: row.DisplayName || "",
  role: row.Role || "student",
  majorName: row.MajorName || "",
  gender: row.Gender || "",
  studentCode: row.StudentCode || "",
  gpa: row.GPA || "",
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
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [preview, setPreview] = useState([]);
  const [originalFile, setOriginalFile] = useState(null);
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);

  /** Bước 1: đọc tệp, gửi backend kiểm tra rồi chuyển sang xem trước. */
  const uploadFile = async (file) => {
    if (!file) return;
    setValidating(true);
    try {
      const uploadedUsers = (await readFirstSheet(file)).map(toImportUser);
      setOriginalFile(file);
      const result = (await userApi.validateImport(uploadedUsers)).data;
      setPreview(buildPreview(result, uploadedUsers));
      notify.success(
        t("fileValidated") || "File validated successfully",
        `${result.summary?.validRows || 0}/${result.summary?.totalRows || 0} valid rows`,
      );
      setStep(1);
    } catch (error) {
      notify.error(t("fileUploadFailed") || "Failed to upload file", getErrorMessage(error) || "Please try again");
    } finally {
      setValidating(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      downloadBlob(await userApi.downloadTemplate(), "UserImportTemplate.xlsx");
      notify.success(t("templateDownloaded") || "Template downloaded");
    } catch {
      writeSheet(TEMPLATE_FALLBACK, "UserImportTemplate.xlsx");
      notify.info(t("templateGeneratedLocally") || "Template generated locally (API error)");
    }
  };

  /** Bước 2: gửi tệp gốc để import. */
  const confirmImport = async () => {
    if (!originalFile) {
      notify.error(t("error") || "Error", t("noFileFound") || "No file found. Please start over.");
      return;
    }
    setImporting(true);
    try {
      const res = await userApi.importFile(originalFile);
      if (res?.data) {
        notify.success(
          t("importSuccess") || "Import Successful",
          `${res.data.createdCount || preview.length} users imported successfully`,
        );
        setStep(2);
      }
    } catch (error) {
      notify.error(t("importFailed") || "Import Failed", getErrorMessage(error) || t("pleaseTryAgain"));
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
