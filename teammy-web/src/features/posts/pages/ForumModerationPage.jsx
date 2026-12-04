import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "@/features/auth/hooks/usePermission";
import { moderationApi, moderationKeys } from "@/features/posts/api/moderationApi";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Field from "@/shared/components/ui/Field";
import PageHeader from "@/shared/components/ui/PageHeader";
import { GUIDES } from "@/shared/constants/guides";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

const RESOLUTIONS = { dismissed: "Bỏ qua", content_removed: "Gỡ bài", warned: "Cảnh cáo", locked: "Khóa tài khoản" };
const STATUSES = { open: "Chờ xử lý", in_progress: "Đang xử lý", resolved: "Đã xử lý", dismissed: "Đã bỏ qua" };
const EMPTY_TERM = { term: "", severity: "flag", language: "vi", isActive: true };

function TermsPanel() {
  const client = useQueryClient();
  const { data, isError } = useQuery({ queryKey: moderationKeys.terms, queryFn: async () => (await moderationApi.terms()).data });
  const [term, setTerm] = useState(EMPTY_TERM);
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const patch = (name, value) => setTerm((previous) => ({ ...previous, [name]: value }));
  async function run(event, upload) {
    event.preventDefault();
    setSaving(true);
    try {
      if (upload) await moderationApi.importTerms(file);
      else {
        const { id, ...body } = term;
        await moderationApi.saveTerm(id, body);
        setTerm(EMPTY_TERM);
      }
      await client.invalidateQueries({ queryKey: moderationKeys.terms });
      notify.success("Đã cập nhật từ ngữ kiểm duyệt.");
    } catch (error) {
      notifyError(error, "Không cập nhật được danh sách.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="card-raised space-y-4 p-5">
      <h2 className="text-lg font-bold">Từ ngữ kiểm duyệt</h2>
      <form className="grid items-end gap-3 md:grid-cols-4" onSubmit={(event) => run(event, false)}>
        <Field label="Từ hoặc cụm từ"><input className="field-input" required maxLength={120} value={term.term} onChange={(e) => patch("term", e.target.value)} /></Field>
        <Field label="Ngôn ngữ"><select className="field-input" value={term.language} onChange={(e) => patch("language", e.target.value)}><option value="vi">Tiếng Việt</option><option value="en">Tiếng Anh</option></select></Field>
        <Field label="Cách xử lý"><select className="field-input" value={term.severity} onChange={(e) => patch("severity", e.target.value)}><option value="flag">Đánh dấu</option><option value="block">Chặn đăng</option></select></Field>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={term.isActive} onChange={(e) => patch("isActive", e.target.checked)} /> Áp dụng</label>
          <button className="btn-primary" disabled={saving || !term.term.trim()}>Lưu</button>
        </div>
      </form>
      {/* Gợi ý đặt dưới cả hàng để nút thẳng hàng với ô chọn tệp. */}
      <form onSubmit={(event) => run(event, true)}>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Nhập Excel">
            <input type="file" accept=".xlsx" className="field-input" onChange={(e) => setFile(e.target.files?.[0])} />
          </Field>
          <button className="btn-outline" disabled={saving || !file}>Nhập từ ngữ</button>
        </div>
        <p className="mt-1 text-xs text-ink-faint">Cột Term, Language (vi/en), Severity (flag/block).</p>
      </form>
      {isError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Không tải được danh sách từ ngữ.</p>}
      <ul className="divide-y divide-line">{data?.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm">
        <span>{item.term} · {item.language} · {item.severity === "block" ? "Chặn đăng" : "Đánh dấu"}{!item.isActive && " · Tắt"}</span>
        <button type="button" className="btn-outline" onClick={() => setTerm(item)}>Sửa</button>
      </li>)}</ul>
    </section>
  );
}

function SanctionsPanel({ userId }) {
  const client = useQueryClient();
  const key = moderationKeys.sanctions(userId);
  const { data } = useQuery({ queryKey: key, queryFn: async () => (await moderationApi.sanctions(userId)).data });
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    setSaving(true);
    try {
      await moderationApi.revoke(selected, reason);
      await client.invalidateQueries({ queryKey: key });
      setSelected(null);
      notify.success("Đã mở khóa tài khoản.");
    } catch (error) {
      notifyError(error, "Không mở được khóa.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="card-raised space-y-3 p-5">
      <h2 className="text-lg font-bold">Lịch sử xử lý tài khoản</h2>
      {data?.length === 0 && <p className="text-sm">Chưa có cảnh cáo hoặc lệnh khóa.</p>}
      <ul className="divide-y divide-line">{data?.map((item) => {
        const active = item.type === "lock" && !item.revokedAt && (!item.endsAt || new Date(item.endsAt) > new Date());
        return <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm">
          <span>{item.type === "lock" ? "Khóa" : "Cảnh cáo"} · {item.reason}
            {item.endsAt && ` · Đến ${new Date(item.endsAt).toLocaleString("vi-VN")}`}
            {item.revokedAt && " · Đã mở khóa"}</span>
          {active && <button type="button" className="btn-outline" onClick={() => { setSelected(item.id); setReason(""); }}>Mở khóa</button>}
        </li>;
      })}</ul>
      <Modal open={Boolean(selected)} title="Mở khóa tài khoản" onClose={() => setSelected(null)}
        footer={<>
          <button type="button" className={BUTTON_SECONDARY} onClick={() => setSelected(null)}>Hủy</button>
          <button type="button" className={BUTTON_PRIMARY} disabled={saving || !reason.trim()} onClick={submit}>Mở khóa</button>
        </>}>
        <Field label="Lý do"><textarea className="field-input" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
      </Modal>
    </section>
  );
}

export default function ForumModerationPage() {
  const canModerate = usePermission("reports.moderate");
  const canManageTerms = usePermission("reports.manage_terms");
  const client = useQueryClient();
  const [filter, setFilter] = useState({ status: "open", source: "", repeatOnly: false, page: 1 });
  const [userId, setUserId] = useState(null);
  const [target, setTarget] = useState(null);
  const [resolution, setResolution] = useState("dismissed");
  const [reason, setReason] = useState("");
  const [days, setDays] = useState("3");
  const [saving, setSaving] = useState(false);
  const reports = useQuery({
    queryKey: [...moderationKeys.reports, filter, userId],
    queryFn: async () => (await moderationApi.list({ ...filter, status: filter.status || undefined, source: filter.source || undefined, userId })).data,
    enabled: canModerate,
  });
  const updateFilter = (name, value) => setFilter((previous) => ({ ...previous, [name]: value, page: name === "page" ? value : 1 }));
  async function resolve() {
    setSaving(true);
    try {
      await moderationApi.resolve(target.id, { resolution, reason, lockDays: resolution === "locked" && days !== "" ? Number(days) : null });
      await Promise.all([moderationKeys.reports, moderationKeys.sanctions(target.targetUserId), ["todos"]].map((queryKey) => client.invalidateQueries({ queryKey })));
      setTarget(null);
      notify.success("Đã xử lý báo cáo.");
    } catch (error) {
      notifyError(error, "Không xử lý được báo cáo.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="space-y-5">
      <PageHeader title="Kiểm duyệt diễn đàn" description="Xử lý báo cáo vi phạm, xem lịch sử tài khoản và quản lý từ ngữ kiểm duyệt." guide={GUIDES.forumModeration} />
      {!canModerate && !canManageTerms && <p role="alert">Bạn không có quyền kiểm duyệt.</p>}
      {canModerate && <>
        <section className="card-raised space-y-4 p-5">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Trạng thái"><select className="field-input" value={filter.status} onChange={(e) => updateFilter("status", e.target.value)}>
              <option value="">Tất cả</option>{Object.entries(STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></Field>
            <Field label="Nguồn"><select className="field-input" value={filter.source} onChange={(e) => updateFilter("source", e.target.value)}>
              <option value="">Tất cả</option><option value="auto">Tự động</option><option value="user">Sinh viên</option>
            </select></Field>
            <label className="flex h-10.5 items-center gap-2 text-sm"><input type="checkbox" checked={filter.repeatOnly} onChange={(e) => updateFilter("repeatOnly", e.target.checked)} /> Tái phạm</label>
            {userId && <button className="btn-outline" onClick={() => { setUserId(null); updateFilter("page", 1); }}>Bỏ lọc tài khoản</button>}
          </div>
          {reports.isPending && <p role="status" className="text-sm text-ink-soft">Đang tải báo cáo…</p>}
          {reports.isError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Không tải được báo cáo.</p>}
          {reports.data?.length === 0 && <p className="text-sm text-ink-soft">Không có báo cáo phù hợp.</p>}
          <ul className="divide-y divide-line">{reports.data?.map((item) => <li key={item.id} className="space-y-2 py-4">
            <p className="text-sm text-ink-soft">{item.targetName ?? "Chưa xác định tác giả"} · {STATUSES[item.status] ?? item.status} · {item.source === "auto" ? "Tự động" : "Sinh viên báo cáo"}{item.repeatCount >= 3 && " · Tái phạm"}</p>
            <p className="font-medium">{item.reason}</p>
            {item.snapshot && <p className="whitespace-pre-wrap break-words rounded-lg bg-sunken p-3 text-sm">{item.snapshot}</p>}
            {item.matchedTerms && item.matchedTerms !== "[]" && <p className="text-sm">Từ khớp: {item.matchedTerms}</p>}
            {item.resolution && <p className="text-sm">{RESOLUTIONS[item.resolution]} · {item.resolutionNote}</p>}
            <div className="flex flex-wrap gap-2">
              {item.targetUserId && <button className="btn-outline" onClick={() => { setUserId(item.targetUserId); setFilter((f) => ({ ...f, status: "", page: 1 })); }}>Lịch sử tài khoản</button>}
              {["open", "in_progress"].includes(item.status) && <button className="btn-primary" onClick={() => { setTarget(item); setReason(""); setResolution("dismissed"); setDays("3"); }}>Xử lý</button>}
            </div>
          </li>)}</ul>
          <div className="flex gap-2">
            <button className="btn-outline" disabled={filter.page <= 1} onClick={() => updateFilter("page", filter.page - 1)}>Trang trước</button>
            <button className="btn-outline" disabled={reports.data?.length !== 25} onClick={() => updateFilter("page", filter.page + 1)}>Trang sau</button>
          </div>
        </section>
        {userId && <SanctionsPanel key={userId} userId={userId} />}
      </>}
      {canManageTerms && <TermsPanel />}
      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title="Xử lý báo cáo"
        footer={<>
          <button type="button" className={BUTTON_SECONDARY} onClick={() => setTarget(null)}>Hủy</button>
          <button type="button" className={BUTTON_PRIMARY} disabled={saving || !reason.trim() || (resolution === "locked" && days !== "" && (!Number.isInteger(Number(days)) || Number(days) < 1 || Number(days) > 365))} onClick={resolve}>Xác nhận</button>
        </>}>
        <div className="space-y-3">
          <Field label="Hành động"><select className="field-input" value={resolution} onChange={(e) => setResolution(e.target.value)}>
            {Object.entries(RESOLUTIONS).map(([value, label]) => <option key={value} value={value} disabled={(value === "content_removed" && !target?.postId) || (["warned", "locked"].includes(value) && !target?.targetUserId)}>{label}</option>)}
          </select></Field>
          {resolution === "locked" && <Field label="Số ngày khóa" hint="Để trống nếu khóa vô thời hạn. Khóa sinh viên sẽ giải phóng chỗ trong nhóm.">
            <input className="field-input" type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />
          </Field>}
          <Field label="Lý do"><textarea className="field-input" maxLength={500} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        </div>
      </Modal>
    </div>
  );
}
