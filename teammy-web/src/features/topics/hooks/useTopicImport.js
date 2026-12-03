import { useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import JSZip from "jszip";
import { useQueryClient } from "@tanstack/react-query";
import { topicApi } from "@/features/topics/api/topicApi";
import { topicKeys } from "@/features/topics/api/topicQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { downloadBlob } from "@/shared/utils/fileUtils";
import { parseMentorEmails } from "@/features/topics/hooks/useTopicForm";

/** Loại tệp nhận: Excel/CSV, hoặc gói .zip chứa Topics.xlsx và tài liệu. */
export const TOPIC_IMPORT_ACCEPT = ".xlsx,.xls,.csv,.zip";

const normalizeHeader = (h) => String(h || "").trim().replace(/\s+/g, "").toLowerCase();

/** Đoán cột theo tên tiêu đề, không phân biệt hoa thường và khoảng trắng. */
const guessColumnKeys = (firstRow) => {
  const keys = Object.keys(firstRow || {});
  const pick = (pred) => keys.find((k) => pred(normalizeHeader(k))) || null;
  return {
    title: pick((h) => h.includes("title") || h.includes("topic")),
    description: pick((h) => h.includes("description") || h.includes("desc")),
    majorName: pick((h) => h.includes("major")),
    semesterCode: pick((h) => h.includes("semester")),
    status: pick((h) => h.includes("status")),
    mentorEmails: pick((h) => h.includes("mentor") && h.includes("email")),
  };
};

const toMentorEmails = (value) =>
  Array.isArray(value) ? value.map((x) => String(x).trim()).filter(Boolean) : parseMentorEmails(value ?? "");

const parseExcelBuffer = (buffer) => {
  const workbook = XLSX.read(buffer, { type: "array" });
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: "" });
  // Bỏ dòng rỗng.
  return (rows || []).filter((row) => Object.values(row).some((v) => String(v).trim() !== ""));
};

const isZipFile = (file) =>
  file.name?.toLowerCase().endsWith(".zip") || file.type === "application/zip" || file.type === "application/x-zip-compressed";

/** Đọc tệp Excel; với .zip thì tìm Topics.xlsx (hoặc tệp Excel/CSV đầu tiên) bên trong. */
const parseTopicFile = async (file) => {
  const buffer = await file.arrayBuffer();
  if (!isZipFile(file)) return parseExcelBuffer(buffer);
  const zip = await JSZip.loadAsync(buffer);
  const entry = zip.file(/(?:^|\/)Topics\.(xlsx|xls|csv)$/i)[0] || zip.file(/\.(xlsx|xls|csv)$/i)[0];
  if (!entry) throw new Error("Không tìm thấy file Excel/CSV trong gói upload. Vui lòng kiểm tra lại.");
  return parseExcelBuffer(await entry.async("arraybuffer"));
};

/** Ghép kết quả kiểm tra của backend với dữ liệu đọc từ tệp. statusLabel: "Valid" | "Warning" | "Error". */
const buildPreview = (validationResult, uploadedTopics) =>
  (validationResult?.rows ?? []).map((row, i) => {
    const data = row.data || uploadedTopics?.[row.rowNumber ? row.rowNumber - 1 : i] || {};
    const mentorEmails = Array.isArray(data.mentorEmails) ? data.mentorEmails : data.mentorEmails ? [String(data.mentorEmails)] : [];
    const issues = (row.columns ?? []).filter((col) => !col.isValid && col.errorMessage).map((col) => `${col.column}: ${col.errorMessage}`);
    if (Array.isArray(row.messages) && row.messages.length > 0) issues.push(...row.messages);
    let statusLabel = row.isValid ? "Valid" : "Error";
    if (issues.length > 0 && row.isValid) statusLabel = "Warning";
    return {
      key: i,
      row: row.rowNumber ?? i + 1,
      title: data.title || "",
      semesterCode: data.semesterCode || "-",
      majorName: data.majorName || "-",
      mentorEmails: mentorEmails.length ? mentorEmails.join(", ") : "-",
      status: String(data.status || "open").toLowerCase(),
      statusLabel,
      issues,
    };
  });

const TEMPLATE_FALLBACK = [
  { title: "AI Tutor", description: "LLM-powered tutor", semesterCode: "2025A", majorCode: "SE", status: "open", mentorEmails: "mentor1@example.com" },
];

/**
 * Import đề tài (moderator) theo 3 bước: tải tệp (đọc, đoán cột, gửi backend kiểm tra) → xem trước → import.
 * step: 0 | 1 | 2.
 */
export const useTopicImport = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [preview, setPreview] = useState([]);
  const [originalFile, setOriginalFile] = useState(null);
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);

  const uploadFile = async (file) => {
    if (!file) return;
    setValidating(true);
    try {
      const parsed = await parseTopicFile(file);
      if (!parsed?.length) {
        notify.error("Tệp trống", "Không có dòng dữ liệu nào trong tệp đã tải lên.");
        return;
      }
      const col = guessColumnKeys(parsed[0]);
      if (!col.title) {
        notify.error("Mẫu không hợp lệ", "Thiếu cột Tiêu đề. Vui lòng dùng mẫu được cung cấp.");
        return;
      }
      setOriginalFile(file);
      const text = (row, key, fallback = "") => (key ? String(row[key] ?? fallback).trim() : fallback);
      const uploadedTopics = parsed.map((row) => ({
        title: text(row, col.title),
        description: text(row, col.description),
        majorName: text(row, col.majorName),
        semesterCode: text(row, col.semesterCode),
        status: text(row, col.status, "open") || "open",
        mentorEmails: toMentorEmails(col.mentorEmails ? row[col.mentorEmails] : ""),
      }));
      const result = (await topicApi.validateImport(uploadedTopics)).data;
      setPreview(buildPreview(result, uploadedTopics));
      notify.success("Kiểm tra hoàn tất", `${result?.summary?.validRows || 0}/${result?.summary?.totalRows || 0} valid rows`);
      setStep(1);
    } catch (error) {
      notify.error("Tải file lên thất bại", error?.message || "Vui lòng thử lại.");
    } finally {
      setValidating(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      downloadBlob(await topicApi.downloadTemplate(), "TopicRegistrationPackage.zip");
      notify.success("Đã tải mẫu xuống");
    } catch {
      // API lỗi: tự tạo gói mẫu gồm Topics.xlsx và thư mục docs.
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(TEMPLATE_FALLBACK), "Template");
      const zip = new JSZip();
      zip.folder("docs");
      zip.file("Topics.xlsx", XLSX.write(workbook, { bookType: "xlsx", type: "array" }));
      downloadBlob({ blob: await zip.generateAsync({ type: "blob" }) }, "TopicRegistrationPackage.zip");
      notify.info("Mẫu được tạo cục bộ (lỗi API)");
    }
  };

  const confirmImport = async () => {
    if (!originalFile) {
      notify.error("Lỗi", "Không tìm thấy file. Vui lòng bắt đầu lại.");
      return;
    }
    setImporting(true);
    try {
      const res = await topicApi.importFile(originalFile);
      if (res?.data) {
        notify.success("Nhập thành công", `${res.data.createdCount || preview.length} topics imported successfully`);
        setStep(2);
        queryClient.invalidateQueries({ queryKey: topicKeys.all() });
      }
    } catch (error) {
      notify.error("Nhập thất bại", getErrorMessage(error) || "Vui lòng thử lại.");
    } finally {
      setImporting(false);
    }
  };

  return {
    step,
    setStep,
    preview,
    errorCount: preview.filter((row) => row.statusLabel === "Error").length,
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
    backToTopics: () => navigate("/moderator/topic"),
  };
};
