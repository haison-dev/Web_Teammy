import { Ban, Eye, Pencil, Plus, Upload, Users } from "lucide-react";
import { ALL_MAJOR, ROLE_FILTERS, STATUS_FILTERS, useManageUsers } from "@/features/users/hooks/useManageUsers";
import { useUserAddForm, useUserEditForm } from "@/features/users/hooks/useUserForms";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Avatar from "@/shared/components/Avatar";
import { AdminPage, Badge, DataTable, EmptyBlock, Field, Panel, RowAction, SearchInput, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";

// Quản lý người dùng (admin): bảng có lọc, xem chi tiết, thêm, sửa, khóa tài khoản. Logic: useManageUsers, useUserAddForm, useUserEditForm.

const ROLE_TONE = { Admin: "rose", Moderator: "violet", Mentor: "amber", Student: "blue" };
const ROLE_LABEL = { Admin: "Quản trị viên", Moderator: "Điều phối viên", Mentor: "Mentor", Student: "Sinh viên" };
const ROLE_OPTIONS = ["Student", "Mentor", "Moderator", "Admin"];

const FORM_ROLE_OPTIONS = ROLE_OPTIONS.map((r) => ({ value: r, label: ROLE_LABEL[r] }));

function RoleBadge({ role }) {
  return <Badge tone={ROLE_TONE[role] || "slate"}>{ROLE_LABEL[role] || role}</Badge>;
}

function StatusBadge({ active }) {
  return <Badge tone={active ? "emerald" : "rose"}>{active ? "Hoạt động" : "Bị khóa"}</Badge>;
}

function SemesterOptions({ semesters }) {
  return (
    <>
      <option value="">Chọn học kỳ</option>
      {semesters.map((s) => (
        <option key={s.semesterId} value={s.semesterId}>
          {s.name || `${s.season} ${s.year}`}
          {s.isActive ? " (đang hoạt động)" : ""}
        </option>
      ))}
    </>
  );
}

function AddUserModal({ p }) {
  const a = useUserAddForm({ open: p.isAddOpen, onClose: p.closeAdd, onAdd: p.applyAdd, majorList: p.majors, existingUsers: p.allUsers });
  const { form } = a;
  return (
    <Modal
      open={p.isAddOpen}
      onClose={p.closeAdd}
      title="Thêm người dùng"
      footer={
        <>
          <button type="button" onClick={p.closeAdd} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={a.submit} disabled={a.submitting} className={BUTTON_PRIMARY}>
            {a.submitting ? "Đang tạo..." : "Tạo người dùng"}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Họ và tên" error={form.errors.name}>
          <input autoFocus className={FIELD_CLASS} {...form.bind("name")} />
        </Field>
        <Field label="Email" error={form.errors.email}>
          <input type="email" className={FIELD_CLASS} {...form.bind("email")} />
        </Field>
        <Field label="Vai trò" error={form.errors.role}>
          <select className={FIELD_CLASS} value={form.values.role ?? ""} onChange={(e) => a.setRole(e.target.value)}>
            {FORM_ROLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
        {a.showMajor && (
          <Field label="Chuyên ngành" error={form.errors.majorId}>
            <select className={FIELD_CLASS} value={form.values.majorId ?? ""} onChange={(e) => form.setFieldValue("majorId", e.target.value || undefined)}>
              <option value="">Chọn chuyên ngành</option>
              {p.majors.map((m) => (
                <option key={m.majorId} value={m.majorId}>
                  {m.majorName}
                </option>
              ))}
            </select>
          </Field>
        )}
        {a.isStudent && (
          <>
            <Field label="Mã sinh viên" error={form.errors.studentCode}>
              <input className={FIELD_CLASS} {...form.bind("studentCode")} />
            </Field>
            <Field label="Điểm trung bình (GPA)" error={form.errors.gpa}>
              <input className={FIELD_CLASS} inputMode="decimal" placeholder="0.0 - 4.0" {...form.bind("gpa")} />
            </Field>
            <Field label="Học kỳ" error={form.errors.semesterId}>
              <select className={FIELD_CLASS} disabled={a.semestersLoading} value={form.values.semesterId ?? ""} onChange={(e) => form.setFieldValue("semesterId", e.target.value || undefined)}>
                <SemesterOptions semesters={a.semesters} />
              </select>
            </Field>
          </>
        )}
      </div>
    </Modal>
  );
}

function EditUserModal({ p }) {
  const e = useUserEditForm({ open: p.isEditOpen, onClose: p.closeEdit, user: p.selectedUser, onSave: p.applyEdit });
  const { form } = e;
  const isStudent = form.values.role === "Student";
  return (
    <Modal
      open={p.isEditOpen}
      onClose={p.closeEdit}
      title="Sửa người dùng"
      footer={
        <>
          <button type="button" onClick={p.closeEdit} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={e.submit} disabled={e.submitting} className={BUTTON_PRIMARY}>
            {e.submitting ? "Đang lưu..." : "Lưu"}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tên hiển thị" error={form.errors.displayName}>
          <input autoFocus className={FIELD_CLASS} {...form.bind("displayName")} />
        </Field>
        <Field label="Email" error={form.errors.email}>
          <input type="email" className={FIELD_CLASS} {...form.bind("email")} />
        </Field>
        <Field label="Vai trò" error={form.errors.role}>
          <select className={FIELD_CLASS} value={form.values.role ?? ""} onChange={(ev) => form.setFieldValue("role", ev.target.value)}>
            {FORM_ROLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Trạng thái">
          <select className={FIELD_CLASS} value={form.values.isActive ? "1" : "0"} onChange={(ev) => form.setFieldValue("isActive", ev.target.value === "1")}>
            <option value="1">Hoạt động</option>
            <option value="0">Bị khóa</option>
          </select>
        </Field>
        <Field label="Chuyên ngành" error={form.errors.majorId}>
          <select className={FIELD_CLASS} disabled={e.majorsLoading} value={form.values.majorId ?? ""} onChange={(ev) => form.setFieldValue("majorId", ev.target.value || undefined)}>
            <option value="">Chọn chuyên ngành</option>
            {e.majors.map((m) => (
              <option key={m.majorId ?? m.id} value={m.majorId ?? m.id}>
                {m.majorName ?? m.name}
              </option>
            ))}
          </select>
        </Field>
        {isStudent && (
          <>
            <Field label="Mã sinh viên" error={form.errors.studentCode}>
              <input className={FIELD_CLASS} {...form.bind("studentCode")} />
            </Field>
            <Field label="Điểm trung bình (GPA)" error={form.errors.gpa}>
              <input className={FIELD_CLASS} inputMode="decimal" {...form.bind("gpa")} />
            </Field>
            <Field label="Học kỳ" error={form.errors.semesterId}>
              <select className={FIELD_CLASS} disabled={e.semestersLoading} value={form.values.semesterId ?? ""} onChange={(ev) => form.setFieldValue("semesterId", ev.target.value || undefined)}>
                <SemesterOptions semesters={e.semesters} />
              </select>
            </Field>
          </>
        )}
      </div>
    </Modal>
  );
}

function DetailRow({ label, children }) {
  if (!children) return null;
  return (
    <div className="flex justify-between gap-4 py-2.5 text-sm">
      <dt className="text-ink-faint dark:text-ink-faint">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

function DetailModal({ p }) {
  const u = p.selectedUser;
  return (
    <Modal open={p.isDetailOpen} onClose={p.closeDetail} title="Chi tiết người dùng" size="max-w-md">
      {p.detailLoading && <p className="mb-3 text-sm text-ink-faint">Đang tải chi tiết...</p>}
      {u && (
        <>
          <div className="flex items-center gap-4">
            <Avatar name={u.displayName || u.name} url={u.avatarUrl} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold text-ink">{u.displayName || u.name}</p>
              <span className="mt-1 flex gap-2">
                <RoleBadge role={u.role} />
                <StatusBadge active={u.isActive} />
              </span>
            </div>
          </div>
          <dl className="mt-4 divide-y divide-line dark:divide-line">
            <DetailRow label="Email">{u.email}</DetailRow>
            <DetailRow label="Điện thoại">{u.phone}</DetailRow>
            <DetailRow label="Mã sinh viên">{u.studentCode}</DetailRow>
            <DetailRow label="Chuyên ngành">{u.major}</DetailRow>
            <DetailRow label="Giới tính">{u.gender}</DetailRow>
            <DetailRow label="Email đã xác minh">{u.emailVerified ? "Đã xác minh" : "Chưa xác minh"}</DetailRow>
            <DetailRow label="Ngày tạo">{u.createdAt ? new Date(u.createdAt).toLocaleDateString("vi-VN") : ""}</DetailRow>
          </dl>
        </>
      )}
    </Modal>
  );
}

export default function ManageUsersPage() {
  const p = useManageUsers();
  const majorOptions = p.majors.map((m) => ({ value: m.majorName, label: m.majorName }));

  const columns = [
    {
      key: "name",
      header: "Người dùng",
      render: (u) => (
        <span className="flex items-center gap-3">
          <Avatar name={u.name} url={u.avatarUrl} size="sm" />
          <span className="min-w-0">
            <span className="block truncate font-semibold text-ink">{u.name}</span>
            <span className="block truncate text-xs text-ink-faint dark:text-ink-faint">{u.email}</span>
          </span>
        </span>
      ),
    },
    { key: "role", header: "Vai trò", render: (u) => <RoleBadge role={u.role} /> },
    { key: "major", header: "Chuyên ngành", render: (u) => u.major || <span className="text-ink-faint">—</span> },
    { key: "studentCode", header: "Mã SV", render: (u) => u.studentCode || <span className="text-ink-faint">—</span> },
    { key: "status", header: "Trạng thái", render: (u) => <StatusBadge active={u.isActive} /> },
    {
      key: "actions",
      header: "",
      className: "w-36 text-right",
      render: (u) => (
        <span className="flex justify-end gap-1">
          <RowAction icon={<Eye size={16} />} label="Xem chi tiết" onClick={() => p.openDetail(u)} />
          <RowAction icon={<Pencil size={16} />} label="Sửa" onClick={() => p.openEdit(u)} />
          <RowAction icon={<Ban size={16} />} label="Khóa tài khoản" tone="rose" disabled={!u.isActive} onClick={() => p.ban(u)} />
        </span>
      ),
    },
  ];

  return (
    <AdminPage
      tone="blue"
      icon={<Users size={22} />}
      title="Quản lý người dùng"
      description="Tài khoản sinh viên, mentor, điều phối viên và quản trị viên."
      actions={
        <>
          <button type="button" onClick={p.goToImport} className="btn-outline px-4 py-2 text-sm">
            <Upload size={15} /> Import Excel
          </button>
          <button type="button" onClick={p.openAdd} className="btn-primary px-4 py-2 text-sm">
            <Plus size={16} /> Thêm người dùng
          </button>
        </>
      }
    >
      <Toolbar>
        <SearchInput value={p.filters.search} onChange={(v) => p.setFilter("search", v)} placeholder="Tìm theo tên hoặc email..." />
        <SelectFilter value={p.filters.role} onChange={(v) => p.setFilter("role", v)} options={ROLE_FILTERS.map((r) => ({ value: r, label: r === "All Roles" ? "Mọi vai trò" : ROLE_LABEL[r] }))} />
        <SelectFilter value={p.filters.status} onChange={(v) => p.setFilter("status", v)} options={STATUS_FILTERS.map((s) => ({ value: s, label: s === "All Status" ? "Mọi trạng thái" : s === "Active" ? "Hoạt động" : "Bị khóa" }))} />
        <SelectFilter value={p.filters.major === ALL_MAJOR ? "" : p.filters.major} onChange={(v) => p.setFilter("major", v || ALL_MAJOR)} options={majorOptions} placeholder="Mọi chuyên ngành" />
      </Toolbar>

      <Panel tone="blue" padded={false}>
        <DataTable columns={columns} rows={p.users} loading={p.loading} onRowClick={p.openDetail} empty={<EmptyBlock icon={<Users size={22} />} title="Không có người dùng phù hợp" />} />
      </Panel>

      <AddUserModal p={p} />
      <EditUserModal p={p} />
      <DetailModal p={p} />
    </AdminPage>
  );
}
