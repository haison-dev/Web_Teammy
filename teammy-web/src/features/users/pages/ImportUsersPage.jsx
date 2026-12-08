import { GUIDES } from "@/shared/constants/guides";
import { Upload } from "lucide-react";
import { useUserImport } from "@/features/users/hooks/useUserImport";
import { AdminPage, Badge } from "@/shared/components/admin/AdminUi";
import ImportWizard from "@/shared/components/admin/ImportWizard";

// Import người dùng từ Excel (admin): tải tệp, xem kết quả kiểm tra, nhập. Logic: useUserImport.
const ROLE_TONE = { Admin: "rose", Moderator: "violet", Mentor: "amber", Student: "blue" };

const COLUMNS = [
  { key: "email", header: "Email", className: "font-semibold text-ink" },
  { key: "displayName", header: "Họ tên" },
  { key: "role", header: "Vai trò", render: (r) => <Badge tone={ROLE_TONE[r.role] || "slate"}>{r.role}</Badge> },
  { key: "majorName", header: "Chuyên ngành" },
  { key: "studentCode", header: "Mã SV" },
  { key: "semesterCode", header: "Học kỳ" },
];

export default function ImportUsersPage() {
  const p = useUserImport();
  return (
    <AdminPage guide={GUIDES.importUsers} tone="blue" icon={<Upload size={22} />} title="Import người dùng" description="Tạo hàng loạt tài khoản từ tệp Excel theo mẫu.">
      <ImportWizard
        step={p.step}
        title="người dùng"
        accept=".xlsx"
        hint="Chọn tệp .xlsx có trang tính Users và các cột theo mẫu."
        columns={COLUMNS}
        preview={p.preview}
        counts={p.counts}
        validating={p.validating}
        importing={p.importing}
        onUpload={p.uploadFile}
        onTemplate={p.downloadTemplate}
        onConfirm={p.confirmImport}
        onRestart={p.restart}
        onBack={p.backToUsers}
        backLabel="Về danh sách người dùng"
        resultText={`Đã tạo ${p.createdCount} tài khoản.`}
      />
    </AdminPage>
  );
}
