import { useState } from "react";
import { Lightbulb, Pencil, Plus, Trash2, X } from "lucide-react";
import { useManageSkills } from "@/features/catalog/hooks/useManageSkills";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import { AdminPage, Badge, DataTable, EmptyBlock, Field, ImportButton, Panel, RowAction, SearchInput, SelectFilter, TemplateButton, Toolbar } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import { GUIDES } from "@/shared/constants/guides";

// Quản lý từ điển kỹ năng (admin): token, vai trò, chuyên ngành và các tên gọi khác (alias). Logic: useManageSkills.

function AliasInput({ value = [], onChange }) {
  const [text, setText] = useState("");
  const add = () => {
    const v = text.trim();
    if (v && !value.some((a) => a.toLowerCase() === v.toLowerCase())) onChange([...value, v]);
    setText("");
  };
  return (
    <div>
      <div className="flex gap-2">
        <input
          className={FIELD_CLASS}
          value={text}
          placeholder="Nhập tên gọi khác rồi nhấn Enter"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" onClick={add} className="btn-outline px-3 text-sm">
          Thêm
        </button>
      </div>
      {value.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {value.map((a) => (
            <li key={a} className="flex items-center gap-1 rounded-full bg-amber-100 py-0.5 pl-2.5 pr-1 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              {a}
              <button type="button" aria-label={`Xóa ${a}`} onClick={() => onChange(value.filter((x) => x !== a))} className="rounded-full p-0.5 hover:bg-amber-200 dark:hover:bg-amber-900">
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ManageSkillsPage() {
  const p = useManageSkills();
  const majorOptions = p.majors.map((m) => ({ value: m.majorName, label: m.majorName }));
  const roleOptions = p.roleOptions.map((r) => ({ value: r, label: r }));

  const columns = [
    {
      key: "token",
      header: "Kỹ năng",
      render: (row) => (
        <span className="flex items-center gap-3 font-semibold text-ink">
          <span className="icon-tile h-9 w-9 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            <Lightbulb size={17} />
          </span>
          {row.token}
        </span>
      ),
    },
    { key: "role", header: "Vai trò", render: (row) => (row.role ? <Badge tone="blue">{row.role}</Badge> : "—") },
    { key: "major", header: "Chuyên ngành", render: (row) => (row.major ? <Badge tone="emerald">{row.major}</Badge> : "—") },
    {
      key: "aliases",
      header: "Tên gọi khác",
      render: (row) =>
        row.aliases?.length ? (
          <span className="flex flex-wrap gap-1">
            {row.aliases.map((a) => (
              <Badge key={a} tone="amber">
                {a}
              </Badge>
            ))}
          </span>
        ) : (
          <span className="text-ink-faint">—</span>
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
    <AdminPage guide={GUIDES.catalogSkills}
      tone="amber"
      icon={<Lightbulb size={22} />}
      title="Quản lý kỹ năng"
      description="Từ điển kỹ năng dùng để gợi ý và lọc trong hồ sơ, bài đăng và đề tài."
      actions={
        <>
          <TemplateButton onClick={p.downloadTemplate} loading={p.templateLoading} />
          <ImportButton inputProps={p.importInputProps} importing={p.importing} />
          <button type="button" onClick={p.openAddModal} className="btn-primary px-4 py-2 text-sm">
            <Plus size={16} /> Thêm kỹ năng
          </button>
        </>
      }
    >
      <Toolbar>
        <SearchInput value={p.filters.search} onChange={p.setSearch} placeholder="Tìm theo kỹ năng..." />
        <SelectFilter value={p.filters.role} onChange={p.setRoleFilter} options={roleOptions} placeholder="Mọi vai trò" />
        <SelectFilter value={p.filters.major} onChange={p.setMajorFilter} options={majorOptions} placeholder="Mọi chuyên ngành" />
      </Toolbar>

      <Panel tone="amber" padded={false}>
        <DataTable columns={columns} rows={p.skills} loading={p.loading} empty={<EmptyBlock icon={<Lightbulb size={22} />} title="Chưa có kỹ năng" />} />
      </Panel>

      <Modal
        open={p.isModalOpen}
        onClose={p.closeModal}
        title={p.editingSkill ? "Sửa kỹ năng" : "Thêm kỹ năng"}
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
          <Field label="Mã kỹ năng (token)" error={p.form.errors.token} hint={p.editingSkill ? "Không đổi được sau khi tạo." : undefined}>
            <input autoFocus className={FIELD_CLASS} disabled={Boolean(p.editingSkill)} {...p.form.bind("token")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vai trò" error={p.form.errors.role}>
              <input className={FIELD_CLASS} placeholder="frontend, backend..." {...p.form.bind("role")} />
            </Field>
            <Field label="Chuyên ngành" error={p.form.errors.major}>
              <select className={FIELD_CLASS} value={p.form.values.major ?? ""} onChange={(e) => p.form.setFieldValue("major", e.target.value || undefined)}>
                <option value="">Chọn chuyên ngành</option>
                {majorOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Tên gọi khác">
            <AliasInput value={p.form.values.aliases} onChange={(v) => p.form.setFieldValue("aliases", v)} />
          </Field>
        </div>
      </Modal>
    </AdminPage>
  );
}
