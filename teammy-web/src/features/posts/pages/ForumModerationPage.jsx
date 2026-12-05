import { usePermission } from "@/features/auth/hooks/usePermission";
import { isActiveLock, useAccountSanctions, useModerationReports, useModerationTerms } from "@/features/posts/hooks/useForumModeration";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Field from "@/shared/components/ui/Field";
import PageHeader from "@/shared/components/ui/PageHeader";
import { GUIDES } from "@/shared/constants/guides";

// Kiểm duyệt diễn đàn (moderator, admin theo quyền): báo cáo vi phạm, lịch sử xử lý tài khoản, từ ngữ kiểm duyệt.
// Logic: useForumModeration.

const RESOLUTIONS = { dismissed: "Bỏ qua", content_removed: "Gỡ bài", warned: "Cảnh cáo", locked: "Khóa tài khoản" };
const STATUSES = { open: "Chờ xử lý", in_progress: "Đang xử lý", resolved: "Đã xử lý", dismissed: "Đã bỏ qua" };

function TermsPanel() {
  const t = useModerationTerms();
  return (
    <section className="card-raised space-y-4 p-5">
      <h2 className="text-lg font-bold">Từ ngữ kiểm duyệt</h2>
      <form className="grid items-end gap-3 md:grid-cols-4" onSubmit={(event) => { event.preventDefault(); t.save(); }}>
        <Field label="Từ hoặc cụm từ"><input className="field-input" required maxLength={120} value={t.term.term} onChange={(e) => t.patch("term", e.target.value)} /></Field>
        <Field label="Ngôn ngữ"><select className="field-input" value={t.term.language} onChange={(e) => t.patch("language", e.target.value)}><option value="vi">Tiếng Việt</option><option value="en">Tiếng Anh</option></select></Field>
        <Field label="Cách xử lý"><select className="field-input" value={t.term.severity} onChange={(e) => t.patch("severity", e.target.value)}><option value="flag">Đánh dấu</option><option value="block">Chặn đăng</option></select></Field>
        <div className="flex h-10.5 items-center gap-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={t.term.isActive} onChange={(e) => t.patch("isActive", e.target.checked)} /> Áp dụng</label>
          <button className="btn-primary" disabled={!t.canSave}>{t.term.id ? "Lưu thay đổi" : "Thêm từ"}</button>
          {t.term.id && <button type="button" className="btn-ghost" onClick={t.cancelEdit}>Hủy sửa</button>}
        </div>
      </form>
      {/* Gợi ý đặt dưới cả hàng để nút thẳng hàng với ô chọn tệp. */}
      <form onSubmit={(event) => { event.preventDefault(); t.importFile(); }}>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Nhập Excel">
            <input key={t.fileKey} type="file" accept=".xlsx" className="field-input" onChange={(e) => t.setFile(e.target.files?.[0] ?? null)} />
          </Field>
          <button className="btn-outline" disabled={!t.canImport}>Nhập từ ngữ</button>
        </div>
        <p className="mt-1 text-xs text-ink-faint">Cột Term, Language (vi/en), Severity (flag/block).</p>
      </form>
      {t.isError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Không tải được danh sách từ ngữ.</p>}
      <ul className="divide-y divide-line">
        {t.terms.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span>{item.term} · {item.language} · {item.severity === "block" ? "Chặn đăng" : "Đánh dấu"}{!item.isActive && " · Tắt"}</span>
            <button type="button" className="btn-outline px-3 py-1.5 text-xs" onClick={() => t.edit(item)}>Sửa</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SanctionsPanel({ userId }) {
  const s = useAccountSanctions(userId);
  return (
    <section className="card-raised space-y-3 p-5">
      <h2 className="text-lg font-bold">Lịch sử xử lý tài khoản</h2>
      {s.isLoaded && s.sanctions.length === 0 && <p className="text-sm text-ink-soft">Chưa có cảnh cáo hoặc lệnh khóa.</p>}
      <ul className="divide-y divide-line">
        {s.sanctions.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span>{item.type === "lock" ? "Khóa" : "Cảnh cáo"} · {item.reason}
              {item.endsAt && ` · Đến ${new Date(item.endsAt).toLocaleString("vi-VN")}`}
              {item.type === "lock" && !item.endsAt && " · Vĩnh viễn"}
              {item.revokedAt && " · Đã mở khóa"}</span>
            {isActiveLock(item) && <button type="button" className="btn-outline px-3 py-1.5 text-xs" onClick={() => s.open(item.id)}>Mở khóa</button>}
          </li>
        ))}
      </ul>
      <Modal open={Boolean(s.selected)} title="Mở khóa tài khoản" onClose={s.close}
        footer={<>
          <button type="button" className={BUTTON_SECONDARY} onClick={s.close}>Hủy</button>
          <button type="button" className={BUTTON_PRIMARY} disabled={s.saving || !s.reason.trim()} onClick={s.revoke}>Mở khóa</button>
        </>}>
        <Field label="Lý do"><textarea className="field-input" maxLength={500} value={s.reason} onChange={(event) => s.setReason(event.target.value)} /></Field>
      </Modal>
    </section>
  );
}

function ResolveModal({ r }) {
  const { target, form } = r;
  return (
    <Modal open={Boolean(target)} onClose={r.close} title="Xử lý báo cáo"
      footer={<>
        <button type="button" className={BUTTON_SECONDARY} onClick={r.close}>Hủy</button>
        <button type="button" className={BUTTON_PRIMARY} disabled={!r.canResolve} onClick={r.resolve}>Xác nhận</button>
      </>}>
      <div className="space-y-3">
        {r.suggestion && <p className="rounded-xl bg-sunken px-3 py-2 text-sm text-ink-soft">{r.suggestion.note}</p>}
        <Field label="Hành động"><select className="field-input" value={form.resolution} onChange={(e) => r.setField("resolution", e.target.value)}>
          {Object.entries(RESOLUTIONS).map(([value, label]) => (
            <option key={value} value={value}
              disabled={(value === "content_removed" && !target?.postId) || (["warned", "locked"].includes(value) && !target?.targetUserId)}>{label}</option>
          ))}
        </select></Field>
        {form.resolution === "locked" && (
          <Field label="Số ngày khóa" hint="Để trống nếu khóa vô thời hạn. Khóa sinh viên sẽ gỡ sinh viên khỏi nhóm đang tham gia.">
            <input className="field-input" type="number" min={1} max={365} value={form.days} onChange={(e) => r.setField("days", e.target.value)} />
          </Field>
        )}
        <Field label="Lý do"><textarea className="field-input" maxLength={500} rows={3} value={form.reason} onChange={(e) => r.setField("reason", e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

export default function ForumModerationPage() {
  const canModerate = usePermission("reports.moderate");
  const canManageTerms = usePermission("reports.manage_terms");
  const r = useModerationReports(canModerate);
  const { filter } = r;

  return (
    <div className="space-y-5">
      <PageHeader title="Kiểm duyệt diễn đàn" description="Xử lý báo cáo vi phạm, xem lịch sử tài khoản và quản lý từ ngữ kiểm duyệt." guide={GUIDES.forumModeration} />
      {!canModerate && !canManageTerms && <p role="alert" className="text-sm text-ink-soft">Bạn không có quyền kiểm duyệt.</p>}
      {canModerate && <>
        <section className="card-raised space-y-4 p-5">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Trạng thái"><select className="field-input" value={filter.status} onChange={(e) => r.updateFilter("status", e.target.value)}>
              <option value="">Tất cả</option>{Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></Field>
            <Field label="Nguồn"><select className="field-input" value={filter.source} onChange={(e) => r.updateFilter("source", e.target.value)}>
              <option value="">Tất cả</option><option value="auto">Tự động</option><option value="user">Sinh viên</option>
            </select></Field>
            <label className="flex h-10.5 items-center gap-2 text-sm"><input type="checkbox" checked={filter.repeatOnly} onChange={(e) => r.updateFilter("repeatOnly", e.target.checked)} /> Tái phạm</label>
            {r.userId && <button type="button" className="btn-outline" onClick={r.clearAccount}>Bỏ lọc tài khoản</button>}
          </div>
          {r.isPending && <p role="status" className="text-sm text-ink-soft">Đang tải báo cáo…</p>}
          {r.isError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Không tải được báo cáo.</p>}
          {r.reports?.length === 0 && <p className="text-sm text-ink-soft">Không có báo cáo phù hợp.</p>}
          <ul className="divide-y divide-line">
            {r.reports?.map((item) => (
              <li key={item.id} className="space-y-2 py-4">
                <p className="text-sm text-ink-soft">{item.targetName ?? "Chưa xác định tác giả"} · {STATUSES[item.status] ?? item.status} · {item.source === "auto" ? "Tự động" : "Sinh viên báo cáo"}{item.repeatCount >= 3 && " · Tái phạm"}</p>
                <p className="font-medium">{item.reason}</p>
                {item.snapshot && <p className="whitespace-pre-wrap break-words rounded-lg bg-sunken p-3 text-sm">{item.snapshot}</p>}
                {item.matchedTerms && item.matchedTerms !== "[]" && <p className="text-sm">Từ khớp: {item.matchedTerms}</p>}
                {item.resolution && <p className="text-sm">{RESOLUTIONS[item.resolution]} · {item.resolutionNote}</p>}
                <div className="flex flex-wrap gap-2">
                  {item.targetUserId && <button type="button" className="btn-outline px-3 py-1.5 text-sm" onClick={() => r.showAccount(item.targetUserId)}>Lịch sử tài khoản</button>}
                  {["open", "in_progress"].includes(item.status) && <button type="button" className="btn-primary px-3 py-1.5 text-sm" onClick={() => r.open(item)}>Xử lý</button>}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <button type="button" className="btn-outline" disabled={filter.page <= 1} onClick={() => r.updateFilter("page", filter.page - 1)}>Trang trước</button>
            <button type="button" className="btn-outline" disabled={r.reports?.length !== 25} onClick={() => r.updateFilter("page", filter.page + 1)}>Trang sau</button>
          </div>
        </section>
        {r.userId && <SanctionsPanel key={r.userId} userId={r.userId} />}
      </>}
      {canManageTerms && <TermsPanel />}
      <ResolveModal r={r} />
    </div>
  );
}
