import { GUIDES } from "@/shared/constants/guides";
import { Upload } from "lucide-react";
import { TOPIC_IMPORT_ACCEPT, useTopicImport } from "@/features/topics/hooks/useTopicImport";
import { AdminPage, Badge } from "@/shared/components/admin/AdminUi";
import ImportWizard from "@/shared/components/admin/ImportWizard";

// Import đề tài từ Excel/CSV hoặc gói .zip kèm tài liệu (điều phối viên). Logic: useTopicImport.

const COLUMNS = [
  { key: "title", header: "Đề tài", className: "font-semibold text-ink" },
  { key: "majorName", header: "Chuyên ngành" },
  { key: "semesterCode", header: "Học kỳ" },
  { key: "mentorEmails", header: "Mentor" },
  { key: "status", header: "Trạng thái", render: (r) => <Badge tone={r.status === "open" ? "emerald" : "slate"}>{r.status === "open" ? "Đang mở" : r.status}</Badge> },
];

export default function ImportTopicsPage() {
  const p = useTopicImport();
  const counts = { valid: p.preview.filter((r) => r.statusLabel === "Valid").length, warning: p.preview.filter((r) => r.statusLabel === "Warning").length, error: p.errorCount };
  return (
    <AdminPage guide={GUIDES.importTopics} tone="violet" icon={<Upload size={22} />} title="Import đề tài" description="Tạo hàng loạt đề tài từ tệp Excel, CSV hoặc gói .zip có tài liệu đính kèm.">
      <ImportWizard
        step={p.step}
        title="đề tài"
        accept={TOPIC_IMPORT_ACCEPT}
        hint="Hỗ trợ .xlsx, .xls, .csv hoặc .zip (chứa Topics.xlsx và tài liệu)."
        columns={COLUMNS}
        preview={p.preview}
        counts={counts}
        validating={p.validating}
        importing={p.importing}
        onUpload={p.uploadFile}
        onTemplate={p.downloadTemplate}
        onConfirm={p.confirmImport}
        onRestart={p.restart}
        onBack={p.backToTopics}
        backLabel="Về quản lý đề tài"
        resultText={`Đã nhập ${counts.valid + counts.warning} đề tài.`}
      />
    </AdminPage>
  );
}
