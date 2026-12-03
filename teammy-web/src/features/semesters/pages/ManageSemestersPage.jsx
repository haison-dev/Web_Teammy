import { GUIDES } from "@/shared/constants/guides";
import { CalendarDays, Eye, Pencil, Plus, Settings2 } from "lucide-react";
import dayjs from "dayjs";
import { ALL_SEASONS, PHASE_LABELS, SEASONS, useManageSemesters } from "@/features/semesters/hooks/useManageSemesters";
import { usePermission } from "@/features/auth/hooks/usePermission";
import Modal,{ BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import { AdminPage, Badge, DataTable, EmptyBlock, Field, Panel, RowAction, SearchInput, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";

// Quản lý học kỳ (admin): danh sách, thêm/sửa, xem chi tiết và chỉnh chính sách tự chọn nhóm/đề tài. Logic: useManageSemesters.

const SEASON_TONE = { Fall: "amber", Spring: "emerald", Summer: "rose" };
const SEASON_LABEL = { Fall: "Fall (Thu)", Spring: "Spring (Xuân)", Summer: "Summer (Hè)" };

const phaseLabel = (phase) => PHASE_LABELS[phase] || (typeof phase === "string" ? phase.replace(/([a-z])([A-Z])/g, "$1 $2") : "—");

const fmt = (value) => (value && dayjs(value).isValid() ? dayjs(value).format("DD/MM/YYYY") : "—");

const POLICY_FIELDS = [
  { key: "teamSelfSelectStart", label: "Bắt đầu tự chọn nhóm", group: "Lập nhóm" },
  { key: "teamSelfSelectEnd", label: "Kết thúc tự chọn nhóm", group: "Lập nhóm" },
  { key: "teamSuggestStart", label: "Bắt đầu gợi ý nhóm", group: "Lập nhóm" },
  { key: "topicSelfSelectStart", label: "Bắt đầu tự chọn đề tài", group: "Chọn đề tài" },
  { key: "topicSelfSelectEnd", label: "Kết thúc tự chọn đề tài", group: "Chọn đề tài" },
  { key: "topicSuggestStart", label: "Bắt đầu gợi ý đề tài", group: "Chọn đề tài" },
];

function SemesterFormModal({ p }) {
  const { form } = p;
  const editing = p.modalMode === "edit";
  return (
    <Modal
      open={p.isModalOpen}
      onClose={p.closeModal}
      title={editing ? "Sửa học kỳ" : "Thêm học kỳ"}
      size="max-w-md"
      footer={
        <>
          <button type="button" onClick={p.closeModal} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={p.submitSemester} disabled={p.savingSemester} className={BUTTON_PRIMARY}>
            {p.savingSemester ? "Đang lưu..." : "Lưu"}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Mùa" error={form.errors.season}>
          <select className={FIELD_CLASS} value={form.values.season ?? ""} onChange={(e) => form.setFieldValue("season", e.target.value || undefined)}>
            <option value="">Chọn mùa</option>
            {SEASONS.map((s) => (
              <option key={s} value={s}>
                {SEASON_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Năm" error={form.errors.year}>
          <input className={FIELD_CLASS} inputMode="numeric" placeholder="2026" {...form.bind("year")} />
        </Field>
        <Field label="Ngày bắt đầu" error={form.errors.startDate}>
          <input type="date" className={FIELD_CLASS} {...form.bind("startDate")} />
        </Field>
        <Field label="Ngày kết thúc" error={form.errors.endDate}>
          <input type="date" className={FIELD_CLASS} {...form.bind("endDate")} />
        </Field>
      </div>
    </Modal>
  );
}

function PolicyModal({ p }) {
  const { policyForm: f } = p;
  const groups = [...new Set(POLICY_FIELDS.map((x) => x.group))];
  return (
    <Modal
      open={p.isPolicyModalOpen}
      onClose={p.closePolicy}
      title={`Chính sách học kỳ${p.selectedSemester ? `: ${p.selectedSemester.season} ${p.selectedSemester.year}` : ""}`}
      size="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={p.closePolicy} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={p.submitPolicy} disabled={p.savingPolicy} className={BUTTON_PRIMARY}>
            {p.savingPolicy ? "Đang lưu..." : "Lưu chính sách"}
          </button>
        </>
      }
    >
      <p className="mb-4 text-sm text-ink-faint dark:text-ink-faint">Các mốc thời gian phải trước ngày bắt đầu học kỳ ({fmt(p.selectedSemester?.startDate)}).</p>
      <div className="space-y-6">
        {groups.map((group) => (
          <fieldset key={group}>
            <legend className="mb-3 text-xs font-extrabold uppercase tracking-wider text-brand-700 dark:text-brand-300">{group}</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              {POLICY_FIELDS.filter((x) => x.group === group).map((x) => (
                <Field key={x.key} label={x.label} error={f.errors[x.key]}>
                  <input type="date" className={FIELD_CLASS} {...f.bind(x.key)} />
                </Field>
              ))}
            </div>
          </fieldset>
        ))}
        <fieldset>
          <legend className="mb-3 text-xs font-extrabold uppercase tracking-wider text-brand-700 dark:text-brand-300">Quy mô nhóm mong muốn</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tối thiểu" error={f.errors.desiredGroupSizeMin}>
              <input className={FIELD_CLASS} inputMode="numeric" {...f.bind("desiredGroupSizeMin")} />
            </Field>
            <Field label="Tối đa" error={f.errors.desiredGroupSizeMax}>
              <input className={FIELD_CLASS} inputMode="numeric" {...f.bind("desiredGroupSizeMax")} />
            </Field>
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}

function DetailModal({ p }) {
  const s = p.selectedSemester;
  const policy = s?.policy;
  return (
    <Modal open={p.isDetailModalOpen} onClose={p.closeDetail} title="Chi tiết học kỳ" size="max-w-lg">
      {p.detailLoading && <p className="mb-3 text-sm text-ink-faint">Đang tải...</p>}
      {s && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-xl font-bold text-ink">
              {s.season} {s.year}
            </h3>
            <Badge tone={s.isActive ? "emerald" : "slate"}>{s.isActive ? "Đang hoạt động" : "Không hoạt động"}</Badge>
            <Badge tone="blue">{phaseLabel(s.phase)}</Badge>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-sunken p-3">
              <dt className="text-xs font-bold uppercase text-ink-faint">Bắt đầu</dt>
              <dd className="mt-1 font-semibold text-ink">{fmt(s.startDate)}</dd>
            </div>
            <div className="rounded-xl bg-sunken p-3">
              <dt className="text-xs font-bold uppercase text-ink-faint">Kết thúc</dt>
              <dd className="mt-1 font-semibold text-ink">{fmt(s.endDate)}</dd>
            </div>
          </dl>
          {policy ? (
            <ul className="divide-y divide-line rounded-xl border border-line text-sm dark:divide-line">
              {POLICY_FIELDS.map((x) => (
                <li key={x.key} className="flex justify-between px-4 py-2.5">
                  <span className="text-ink-faint dark:text-ink-faint">{x.label}</span>
                  <span className="font-semibold text-ink">{fmt(policy[x.key])}</span>
                </li>
              ))}
              <li className="flex justify-between px-4 py-2.5">
                <span className="text-ink-faint dark:text-ink-faint">Quy mô nhóm</span>
                <span className="font-semibold text-ink">
                  {policy.desiredGroupSizeMin} - {policy.desiredGroupSizeMax} người
                </span>
              </li>
            </ul>
          ) : (
            <p className="text-sm text-ink-faint">Học kỳ chưa có chính sách.</p>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function ManageSemestersPage() {
  const p = useManageSemesters();
  const canManage = usePermission("semesters.manage");
  const canEditPolicy = usePermission("semesters.policy");

  const columns = [
    {
      key: "name",
      header: "Học kỳ",
      render: (s) => (
        <span className="flex items-center gap-3 font-semibold text-ink">
          <span className={`icon-tile h-9 w-9 ${s.isActive ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-sunken text-ink-soft dark:text-ink-faint"}`}>
            <CalendarDays size={17} />
          </span>
          {s.season} {s.year}
        </span>
      ),
    },
    { key: "season", header: "Mùa", render: (s) => <Badge tone={SEASON_TONE[s.season] || "slate"}>{s.season}</Badge> },
    { key: "range", header: "Thời gian", render: (s) => `${fmt(s.startDate)} → ${fmt(s.endDate)}` },
    { key: "status", header: "Trạng thái", render: (s) => <Badge tone={s.isActive ? "emerald" : "slate"}>{s.isActive ? "Đang hoạt động" : "Không hoạt động"}</Badge> },
    {
      key: "actions",
      header: "",
      className: "w-36 text-right",
      render: (s) => (
        <span className="flex justify-end gap-1">
          <RowAction icon={<Eye size={16} />} label="Xem chi tiết" onClick={() => p.openDetail(s)} />
          {canEditPolicy && <RowAction icon={<Settings2 size={16} />} label="Chính sách" tone="blue" onClick={() => p.openPolicy(s)} />}
          {canManage && <RowAction icon={<Pencil size={16} />} label="Sửa" onClick={() => p.openEdit(s)} />}
        </span>
      ),
    },
  ];

  return (
    <AdminPage guide={GUIDES.semesterManage}
      tone="emerald"
      icon={<CalendarDays size={22} />}
      title="Quản lý học kỳ"
      description="Học kỳ và các mốc thời gian lập nhóm, chọn đề tài."
      actions={
        canManage && (
          <button type="button" onClick={p.openCreate} className="btn-primary px-4 py-2 text-sm">
            <Plus size={16} /> Thêm học kỳ
          </button>
        )
      }
    >
      <Toolbar>
        <SearchInput value={p.filters.search} onChange={p.setSearch} placeholder="Tìm học kỳ..." />
        <SelectFilter
          value={p.filters.season === ALL_SEASONS ? "" : p.filters.season}
          onChange={(v) => p.setSeasonFilter(v || ALL_SEASONS)}
          options={SEASONS.map((s) => ({ value: s, label: SEASON_LABEL[s] }))}
          placeholder="Mọi mùa"
        />
      </Toolbar>

      <Panel tone="emerald" padded={false}>
        <DataTable columns={columns} rows={p.semesters} rowKey="semesterId" loading={p.loading} onRowClick={p.openDetail} empty={<EmptyBlock icon={<CalendarDays size={22} />} title="Chưa có học kỳ" />} />
      </Panel>

      <SemesterFormModal p={p} />
      <PolicyModal p={p} />
      <DetailModal p={p} />
    </AdminPage>
  );
}
