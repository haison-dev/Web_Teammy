import { Briefcase, Pencil, Plus, Trash2 } from "lucide-react";
import { useManagePositions } from "@/features/catalog/hooks/useManagePositions";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import { AdminPage, Badge, DataTable, EmptyBlock, Field, ImportButton, Panel, RowAction, SearchInput, SelectFilter, TemplateButton, Toolbar } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import { GUIDES } from "@/shared/constants/guides";

// Quản lý vị trí công việc theo chuyên ngành (admin). Logic: useManagePositions.
export default function ManagePositionsPage() {
  const p = useManagePositions();
  const majorOptions = p.majors.map((m) => ({ value: m.majorId, label: m.majorName }));

  const columns = [
    {
      key: "positionName",
      header: "Vị trí",
      render: (row) => (
        <span className="flex items-center gap-3 font-semibold text-ink">
          <span className="icon-tile h-9 w-9 bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300">
            <Briefcase size={17} />
          </span>
          {row.positionName}
        </span>
      ),
    },
    { key: "majorName", header: "Chuyên ngành", render: (row) => (row.majorName ? <Badge tone="emerald">{row.majorName}</Badge> : "—") },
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
    <AdminPage guide={GUIDES.catalogPositions}
      tone="violet"
      icon={<Briefcase size={22} />}
      title="Quản lý vị trí"
      description="Các vị trí công việc sinh viên có thể chọn, theo từng chuyên ngành."
      actions={
        <>
          <TemplateButton onClick={p.downloadTemplate} loading={p.templateLoading} />
          <ImportButton inputProps={p.importInputProps} importing={p.importing} />
          <button type="button" onClick={p.openAddModal} className="btn-primary px-4 py-2 text-sm">
            <Plus size={16} /> Thêm vị trí
          </button>
        </>
      }
    >
      <Toolbar>
        <SearchInput value={p.filters.search} onChange={p.setSearch} placeholder="Tìm vị trí..." />
        <SelectFilter value={p.filters.majorId} onChange={p.setMajorFilter} options={majorOptions} placeholder="Tất cả chuyên ngành" />
      </Toolbar>

      <Panel tone="violet" padded={false}>
        <DataTable columns={columns} rows={p.positions} loading={p.loading} empty={<EmptyBlock icon={<Briefcase size={22} />} title="Chưa có vị trí" />} />
      </Panel>

      <Modal
        open={p.isModalOpen}
        onClose={p.closeModal}
        title={p.editingPosition ? "Sửa vị trí" : "Thêm vị trí"}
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
        <div className="space-y-4">
          <Field label="Chuyên ngành" error={p.form.errors.majorId}>
            <select className={FIELD_CLASS} value={p.form.values.majorId ?? ""} onChange={(e) => p.form.setFieldValue("majorId", e.target.value || undefined)}>
              <option value="">Chọn chuyên ngành</option>
              {majorOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tên vị trí" error={p.form.errors.name}>
            <input autoFocus className={FIELD_CLASS} {...p.form.bind("name")} />
          </Field>
        </div>
      </Modal>
    </AdminPage>
  );
}
