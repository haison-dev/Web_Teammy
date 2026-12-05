import { BookOpen, Eye, FileText, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { ALL_STATUS, useTopicManagement } from "@/features/topics/hooks/useTopicManagement";
import { useTopicForm } from "@/features/topics/hooks/useTopicForm";
import { useTopicDetail } from "@/features/topics/hooks/useTopicDetail";
import { usePermission } from "@/features/auth/hooks/usePermission";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import { AdminPage, Badge, DataTable, EmptyBlock, Field, Panel, RowAction, SearchInput, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import { GUIDES } from "@/shared/constants/guides";

// Quản lý đề tài (điều phối viên): danh sách, lọc, xem chi tiết, thêm/sửa/xóa, import. Logic: useTopicManagement, useTopicForm, useTopicDetail.

const STATUS_LABEL = { open: "Đang mở", closed: "Đã đóng", available: "Đang mở" };

function TopicFormModal({ open, topic, onClose, onSuccess }) {
  const t = useTopicForm({ open, topic, onClose, onSuccess });
  const { form } = t;
  const file = form.values.registrationFile;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.mode === "edit" ? "Sửa đề tài" : "Thêm đề tài"}
      size="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={t.cancel} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={t.submit} disabled={t.submitting} className={BUTTON_PRIMARY}>
            {t.submitting ? "Đang lưu..." : "Lưu"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Tên đề tài" error={form.errors.title}>
          <input autoFocus className={FIELD_CLASS} {...form.bind("title")} />
        </Field>
        <Field label="Mô tả" error={form.errors.description}>
          <textarea rows={4} className={FIELD_CLASS} {...form.bind("description")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Chuyên ngành" error={form.errors.majorId}>
            <select className={FIELD_CLASS} value={form.values.majorId ?? ""} onChange={(e) => form.setFieldValue("majorId", e.target.value || undefined)}>
              <option value="">Chọn chuyên ngành</option>
              {t.majors.map((m) => (
                <option key={m.majorId} value={m.majorId}>
                  {m.majorName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Học kỳ" error={form.errors.semesterId}>
            <select className={FIELD_CLASS} value={form.values.semesterId ?? ""} onChange={(e) => form.setFieldValue("semesterId", e.target.value || undefined)}>
              <option value="">Chọn học kỳ</option>
              {t.semesters.map((s) => (
                <option key={s.semesterId} value={s.semesterId}>
                  {s.season} {s.year}
                  {s.isActive ? " (đang hoạt động)" : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Trạng thái" error={form.errors.status}>
            <select className={FIELD_CLASS} value={form.values.status ?? "open"} onChange={(e) => form.setFieldValue("status", e.target.value)}>
              <option value="open">Đang mở</option>
              <option value="closed">Đã đóng</option>
            </select>
          </Field>
        </div>
        <Field label="Email mentor" error={form.errors.mentorEmails} hint="Nhiều mentor: ngăn cách bằng dấu phẩy, chấm phẩy hoặc xuống dòng.">
          <textarea rows={2} className={FIELD_CLASS} {...form.bind("mentorEmails")} />
        </Field>
        <Field label="Tệp đăng ký đề tài" error={form.errors.registrationFile} hint={t.mode === "create" ? "Bắt buộc khi thêmới." : undefined}>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-line-strong px-4 py-3 text-sm hover:border-brand-400">
            <FileText size={18} className="text-brand-700" />
            <span className="min-w-0 flex-1 truncate text-ink-soft dark:text-ink-faint">{file?.name || "Chọn tệp..."}</span>
            <input hidden type="file" onChange={(e) => form.setFieldValue("registrationFile", e.target.files?.[0] || null)} />
          </label>
        </Field>
      </div>
    </Modal>
  );
}

function TopicDetailModal({ open, onClose, topicId, topic }) {
  const d = useTopicDetail({ open, topicId, topicDetails: topic });
  const s = d.summary;
  return (
    <Modal open={open} onClose={onClose} title="Chi tiết đề tài" size="max-w-xl">
      {d.loading && <p className="mb-3 text-sm text-ink-faint">Đang tải...</p>}
      {s && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-xl font-bold text-ink">{s.title}</h3>
            <Badge tone={s.isOpen ? "emerald" : "slate"}>{s.isOpen ? "Đang mở" : "Đã đóng"}</Badge>
          </div>
          <p className="whitespace-pre-line text-sm leading-6 text-ink-soft dark:text-ink-faint">{s.description}</p>
          <dl className="divide-y divide-line rounded-xl border border-line text-sm dark:divide-line">
            {[
              ["Mentor", s.mentor],
              ["Chuyên ngành", s.major],
              ["Học kỳ", s.semesterLabel],
              ["Nhóm đã nhận", s.groupLabel],
              ["Ngày tạo", s.createdAt ? new Date(s.createdAt).toLocaleDateString("vi-VN") : null],
            ]
              .filter(([, v]) => v && v !== "-")
              .map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-ink-faint dark:text-ink-faint">{k}</dt>
                  <dd className="text-right font-medium text-ink">{v}</dd>
                </div>
              ))}
          </dl>
        </div>
      )}
    </Modal>
  );
}

export default function TopicManagementPage() {
  const p = useTopicManagement();
  // Không có topics.manage (vd. admin xem chỉ đọc) thì chỉ còn nút xem chi tiết.
  const canManage = usePermission("topics.manage");

  const columns = [
    {
      key: "topicName",
      header: "Đề tài",
      render: (t) => (
        <span className="flex items-center gap-3">
          <span className="icon-tile h-9 w-9 bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300">
            <BookOpen size={17} />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold text-ink">{t.topicName}</span>
            <span className="block truncate text-xs text-ink-faint dark:text-ink-faint">{t.majorName || "—"}</span>
          </span>
        </span>
      ),
    },
    { key: "mentorName", header: "Mentor", render: (t) => t.mentorName || <span className="text-ink-faint">—</span> },
    { key: "groupName", header: "Nhóm", render: (t) => (t.groupName ? <Badge tone="amber">{t.groupName}</Badge> : <span className="text-ink-faint">Chưa có</span>) },
    { key: "createdAt", header: "Ngày tạo", className: "whitespace-nowrap" },
    { key: "status", header: "Trạng thái", render: (t) => <Badge tone={t.status === "closed" ? "slate" : "emerald"}>{STATUS_LABEL[t.status] || t.status}</Badge> },
    {
      key: "actions",
      header: "",
      className: "w-36 text-right",
      render: (t) => (
        <span className="flex justify-end gap-1">
          <RowAction icon={<Eye size={16} />} label="Xem chi tiết" onClick={() => p.openDetail(t)} />
          {canManage && <RowAction icon={<Pencil size={16} />} label="Sửa" onClick={() => p.openEdit(t)} />}
          {canManage && <RowAction icon={<Trash2 size={16} />} label={t.hasGroup ? "Không thể xóa (đề tài đã có nhóm)" : "Xóa"} tone="rose" disabled={t.hasGroup} onClick={() => p.remove(t)} />}
        </span>
      ),
    },
  ];

  return (
    <AdminPage guide={GUIDES.topicManagement}
      tone="violet"
      icon={<BookOpen size={22} />}
      title="Quản lý đề tài"
      description="Kho đề tài của học kỳ, mentor phụ trách và nhóm đã nhận."
      actions={
        canManage && <>
          <button type="button" onClick={p.goToImport} className="btn-outline px-4 py-2 text-sm">
            <Upload size={15} /> Nhập Excel
          </button>
          <button type="button" onClick={p.openCreate} className="btn-primary px-4 py-2 text-sm">
            <Plus size={16} /> Thêm đề tài
          </button>
        </>
      }
    >
      <Toolbar>
        <SearchInput value={p.filters.search} onChange={(v) => p.setFilter("search", v)} placeholder="Tìm đề tài, mentor..." />
        <SelectFilter
          value={p.filters.status === ALL_STATUS ? "" : p.filters.status}
          onChange={(v) => p.setFilter("status", v || ALL_STATUS)}
          options={[
            { value: "open", label: "Đang mở" },
            { value: "closed", label: "Đã đóng" },
          ]}
          placeholder="Mọi trạng thái"
        />
      </Toolbar>

      <Panel tone="violet" padded={false}>
        <DataTable columns={columns} rows={p.topics} loading={p.loading} onRowClick={p.openDetail} empty={<EmptyBlock icon={<BookOpen size={22} />} title="Chưa có đề tài phù hợp" />} />
      </Panel>

      <TopicFormModal
        key={p.isEditOpen ? p.currentTopicId || "edit" : "create"}
        open={p.isCreateOpen || p.isEditOpen}
        topic={p.isEditOpen ? p.currentTopic : null}
        onClose={() => {
          p.closeCreate();
          p.closeEdit();
        }}
        onSuccess={p.refetch}
      />
      <TopicDetailModal open={p.isDetailOpen} onClose={p.closeDetail} topicId={p.currentTopicId} topic={p.currentTopic} />
    </AdminPage>
  );
}
