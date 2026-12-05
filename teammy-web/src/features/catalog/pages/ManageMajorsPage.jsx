import { GraduationCap, Pencil, Plus, Trash2 } from "lucide-react";
import { useManageMajors } from "@/features/catalog/hooks/useManageMajors";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import { AdminPage, DataTable, EmptyBlock, Field, ImportButton, Panel, RowAction, SearchInput, TemplateButton, Toolbar } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import { GUIDES } from "@/shared/constants/guides";

// Quản lý chuyên ngành (admin). Logic: useManageMajors.
export default function ManageMajorsPage() {
  const p = useManageMajors();

  const columns = [
    {
      key: "majorName",
      header: "Chuyên ngành",
      render: (row) => (
        <span className="flex items-center gap-3 font-semibold text-ink">
          <span className="icon-tile h-9 w-9 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            <GraduationCap size={17} />
          </span>
          {row.majorName}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "w-28 text-right",
      render: (row) => (
        <span className="flex justify-end gap-1">
          <RowAction icon={<Pencil size={16} />} label="Sửa" onClick={() => p.openEditModal(row)} />
          <RowAction icon={<Trash2 size={16} />} label="Xóa" tone="rose" onClick={() => p.remove(row)} />
        </span>
      ),
    },
  ];

  return (
    <AdminPage guide={GUIDES.catalogMajors}
      tone="emerald"
      icon={<GraduationCap size={22} />}
      title="Quản lý chuyên ngành"
      description="Danh mục chuyên ngành dùng cho sinh viên, đề tài và kỹ năng."
      actions={
        <>
          <TemplateButton onClick={p.downloadTemplate} loading={p.templateLoading} />
          <ImportButton inputProps={p.importInputProps} importing={p.importing} />
          <button type="button" onClick={p.openAddModal} className="btn-primary px-4 py-2 text-sm">
            <Plus size={16} /> Thêm chuyên ngành
          </button>
        </>
      }
    >
      <Toolbar>
        <SearchInput value={p.search} onChange={p.setSearch} placeholder="Tìm chuyên ngành..." />
      </Toolbar>

      <Panel tone="emerald" padded={false}>
        <DataTable
          columns={columns}
          rows={p.majors}
          loading={p.loading}
          empty={
            <EmptyBlock icon={<GraduationCap size={22} />} title="Chưa có chuyên ngành">
              Thêm thủ công hoặc import từ Excel.
            </EmptyBlock>
          }
        />
      </Panel>

      <Modal
        open={p.isModalOpen}
        onClose={p.closeModal}
        title={p.editingMajor ? "Sửa chuyên ngành" : "Thêm chuyên ngành"}
        size="max-w-md"
        footer={
          <>
            <button type="button" onClick={p.closeModal} className={BUTTON_SECONDARY}>
              Hủy
            </button>
            <button type="button" onClick={p.save} disabled={p.saving} className={BUTTON_PRIMARY}>
              {p.saving ? "Đang lưu..." : "Lưu"}
            </button>
          </>
        }
      >
        <Field label="Tên chuyên ngành" error={p.form.errors.name}>
          <input autoFocus className={FIELD_CLASS} {...p.form.bind("name")} onKeyDown={(e) => e.key === "Enter" && p.save()} />
        </Field>
      </Modal>
    </AdminPage>
  );
}
