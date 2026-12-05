import { useState } from "react";
import { MessageSquareText, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useFeedbackTab } from "@/features/feedback/hooks/useFeedbackTab";
import { useFeedbackForm, useFeedbackStatusForm } from "@/features/feedback/hooks/useFeedbackForms";
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES, NEXT_FEEDBACK_STATUSES, getFeedbackCategoryKey, getFeedbackId, getFeedbackStatus } from "@/features/feedback/utils/feedbackUtils";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Avatar from "@/shared/components/Avatar";
import { Badge, EmptyBlock, Field, SearchInput, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";
import FormField from "@/shared/components/ui/Field";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

// Phản hồi của mentor cho nhóm: danh sách có lọc, gửi/sửa/xóa (mentor được phân công). Logic: useFeedbackTab, useFeedbackForm.

const STATUS = {
  submitted: { label: "Đã gửi", tone: "blue" },
  acknowledged: { label: "Đã xác nhận", tone: "emerald" },
  follow_up_requested: { label: "Cần hỗ trợ thêm", tone: "amber" },
  resolved: { label: "Đã giải quyết", tone: "slate" },
};
const CATEGORY = {
  projectProgress: "Tiến độ dự án",
  codeQuality: "Chất lượng code",
  technicalSkills: "Kỹ năng kỹ thuật",
  teamwork: "Làm việc nhóm",
  other: "Khác",
};

function Stars({ value }) {
  if (!value) return null;
  return (
    <span className="flex items-center gap-0.5 text-amber-500" title={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={14} className={i <= value ? "fill-current" : "text-ink-faint dark:text-ink-soft"} />
      ))}
    </span>
  );
}

function FeedbackFormModal({ open, initial, onSubmit, onClose, submitting, title, submitLabel }) {
  const f = useFeedbackForm({ open, initialValues: initial, onSubmit, onClose });
  const { form } = f;
  return (
    <Modal
      open={open}
      onClose={f.close}
      title={title}
      size="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={f.close} className={BUTTON_SECONDARY}>
            Hủy
          </button>
          <button type="button" onClick={f.submit} disabled={submitting} className={BUTTON_PRIMARY}>
            {submitting ? "Đang lưu..." : submitLabel}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Tóm tắt" error={form.errors.summary}>
          <input className={FIELD_CLASS} {...form.bind("summary")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Chủ đề" error={form.errors.category}>
            <select className={FIELD_CLASS} value={form.values.category ?? ""} onChange={(e) => form.setFieldValue("category", e.target.value || undefined)}>
              <option value="">Chọn chủ đề</option>
              {FEEDBACK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY[c]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Đánh giá" error={form.errors.rating}>
            <span className="flex items-center gap-1 py-1.5" onMouseLeave={() => f.setHoverRating(0)}>
              {[1, 2, 3, 4, 5].map((i) => (
                <button key={i} type="button" aria-label={`${i} sao`} onMouseEnter={() => f.setHoverRating(i)} onClick={() => f.setRating(i)} className="text-amber-500">
                  <Star size={24} className={i <= f.displayRating ? "fill-current" : "text-ink-faint dark:text-ink-soft"} />
                </button>
              ))}
            </span>
          </Field>
        </div>
        <Field label="Chi tiết" error={form.errors.details}>
          <textarea rows={3} className={FIELD_CLASS} {...form.bind("details")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Vướng mắc (nếu có)" error={form.errors.blockers}>
            <textarea rows={3} className={FIELD_CLASS} {...form.bind("blockers")} />
          </Field>
          <Field label="Bước tiếp theo" error={form.errors.nextSteps}>
            <textarea rows={3} className={FIELD_CLASS} {...form.bind("nextSteps")} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function FeedbackStatusModal({ feedback, onUpdateStatus, onClose }) {
  const options = NEXT_FEEDBACK_STATUSES[getFeedbackStatus(feedback.status)] || [];
  const { form, submitting, submit } = useFeedbackStatusForm({
    feedback,
    onUpdateStatus: async (id, values) => {
      await onUpdateStatus(id, values);
      onClose();
    },
  });
  return (
    <Modal open title="Cập nhật trạng thái phản hồi" onClose={submitting ? undefined : onClose} footer={
      <>
        <button type="button" className={BUTTON_SECONDARY} onClick={onClose} disabled={submitting}>Hủy</button>
        <button type="button" className={BUTTON_PRIMARY} onClick={submit} disabled={submitting}>Lưu</button>
      </>
    }>
      <div className="space-y-4">
        <p className="text-sm font-semibold">{feedback.summary}</p>
        <FormField label="Trạng thái" error={form.errors.status}>
          <select className={FIELD_CLASS} {...form.bind("status")}>
            <option value="">Chọn trạng thái</option>
            {options.map((status) => <option key={status} value={status}>{STATUS[status].label}</option>)}
          </select>
        </FormField>
        <FormField label="Ghi chú của nhóm (không bắt buộc)">
          <textarea rows={3} className={FIELD_CLASS} {...form.bind("note")} />
        </FormField>
      </div>
    </Modal>
  );
}

export default function FeedbackPanel({ groupId, isMentor, groupDetail, canUpdateStatus = false }) {
  const f = useFeedbackTab({ groupId, isMentor, groupDetail });
  const [expanded, setExpanded] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const lastPage = Math.max(1, Math.ceil(f.totalItems / f.pageSize));

  return (
    <section className="card-raised overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 className="flex items-center gap-2.5 font-display text-[13px] font-extrabold uppercase tracking-wider text-ink-soft">
          <span className="icon-tile h-8 w-8 bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300">
            <MessageSquareText size={16} />
          </span>
          Phản hồi ({f.totalItems})
        </h2>
        {f.canSendFeedback && (
          <button type="button" onClick={f.openSend} className="btn-primary px-4 py-2 text-sm">
            <Plus size={16} /> Gửi phản hồi
          </button>
        )}
      </div>

      <div className="border-b border-line p-4">
        <Toolbar>
          <SearchInput value={f.searchQuery} onChange={f.setSearchQuery} placeholder="Tìm phản hồi..." />
          <SelectFilter
            value={f.statusFilter === "all" ? "" : f.statusFilter}
            onChange={(v) => f.setStatusFilter(v || "all")}
            options={FEEDBACK_STATUSES.map((s) => ({ value: s, label: STATUS[s].label }))}
            placeholder="Mọi trạng thái"
          />
        </Toolbar>
      </div>

      {f.loading ? (
        <p className="px-5 py-10 text-center text-sm text-ink-faint">Đang tải phản hồi...</p>
      ) : f.feedback.length === 0 ? (
        <EmptyBlock icon={<MessageSquareText size={22} />} title="Chưa có phản hồi nào">
          {f.canSendFeedback ? "Gửi phản hồi đầu tiên cho nhóm." : "Phản hồi của mentor sẽ hiện ở đây."}
        </EmptyBlock>
      ) : (
        <ul className="divide-y divide-line dark:divide-line">
          {f.feedback.map((item) => {
            const id = getFeedbackId(item);
            const st = STATUS[getFeedbackStatus(item.status)];
            const cat = getFeedbackCategoryKey(item.category);
            const open = expanded === id;
            const statusKey = getFeedbackStatus(item.status);
            const canHandle = canUpdateStatus && NEXT_FEEDBACK_STATUSES[statusKey].length > 0;
            // Mentor chỉ sửa, xóa được khi nhóm chưa xử lý (backend cũng chặn).
            const canEdit = f.canSendFeedback && statusKey === "submitted";
            return (
              <li key={id} className="px-5 py-4">
                <div className="flex items-start gap-3">
                  <Avatar name={item.mentorName} url={item.mentorAvatar} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink">{item.summary}</p>
                      <Badge tone={st.tone}>{st.label}</Badge>
                      {canUpdateStatus && statusKey === "submitted" && <Badge tone="rose">Cần bạn xử lý</Badge>}
                      {cat && <Badge tone="violet">{CATEGORY[cat]}</Badge>}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-faint dark:text-ink-faint">
                      <span>{item.mentorName}</span>
                      <span>{timeAgoFrom(item.createdAt)}</span>
                      <Stars value={item.rating} />
                      {item.acknowledgedAt && <span>Nhóm xử lý {timeAgoFrom(item.acknowledgedAt)}</span>}
                    </p>
                    {open && (
                      <dl className="mt-3 space-y-2 text-sm">
                        {[
                          ["Chi tiết", item.details],
                          ["Vướng mắc", item.blockers],
                          ["Bước tiếp theo", item.nextSteps],
                          ["Ghi chú của nhóm", item.acknowledgedNote],
                        ]
                          .filter(([, v]) => v)
                          .map(([k, v]) => (
                            <div key={k}>
                              <dt className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{k}</dt>
                              <dd className="whitespace-pre-line leading-6 text-ink-soft dark:text-ink-faint">{v}</dd>
                            </div>
                          ))}
                      </dl>
                    )}
                    <div className="mt-2 flex flex-wrap gap-4 text-xs font-semibold text-brand-700 dark:text-brand-300">
                      <button type="button" onClick={() => setExpanded(open ? null : id)} className="hover:underline">
                        {open ? "Thu gọn" : "Xem chi tiết"}
                      </button>
                      {canHandle && (
                        <button type="button" onClick={() => setStatusTarget(item)} className="hover:underline">
                          {statusKey === "submitted" ? "Xử lý phản hồi" : "Cập nhật trạng thái"}
                        </button>
                      )}
                    </div>
                  </div>
                  {canEdit && (
                    <span className="flex gap-1">
                      <button type="button" aria-label="Sửa" onClick={() => f.openEdit(item)} className="rounded-lg p-1.5 text-ink-faint hover:bg-sunken">
                        <Pencil size={15} />
                      </button>
                      <button type="button" aria-label="Xóa" onClick={() => f.deleteFeedback(item)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950">
                        <Trash2 size={15} />
                      </button>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {lastPage > 1 && (
        <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3 text-sm">
          <button type="button" disabled={f.page <= 1} onClick={() => f.setPage(f.page - 1)} className="btn-outline px-3 py-1.5">
            Trước
          </button>
          <span className="font-semibold">
            {f.page} / {lastPage}
          </span>
          <button type="button" disabled={f.page >= lastPage} onClick={() => f.setPage(f.page + 1)} className="btn-outline px-3 py-1.5">
            Sau
          </button>
        </div>
      )}

      <FeedbackFormModal open={f.sendOpen} title="Gửi phản hồi cho nhóm" submitLabel="Gửi phản hồi" onSubmit={f.sendFeedback} onClose={f.closeSend} submitting={f.submitting} />
      <FeedbackFormModal open={Boolean(f.editingFeedback)} initial={f.editingFeedback} title="Sửa phản hồi" submitLabel="Lưu thay đổi" onSubmit={f.updateFeedback} onClose={f.closeEdit} submitting={f.submitting} />
      {canUpdateStatus && statusTarget && (
        <FeedbackStatusModal feedback={statusTarget} onUpdateStatus={f.updateStatus} onClose={() => setStatusTarget(null)} />
      )}
    </section>
  );
}
