import { useState } from "react";
import { MessageSquareText, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useFeedbackTab } from "@/features/feedback/hooks/useFeedbackTab";
import { useFeedbackForm } from "@/features/feedback/hooks/useFeedbackForms";
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES, getFeedbackCategoryKey, getFeedbackId, getFeedbackStatus } from "@/features/feedback/utils/feedbackUtils";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import Avatar from "@/shared/components/Avatar";
import { Badge, EmptyBlock, Field, SearchInput, SelectFilter, Toolbar } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

// Phản hồi của mentor cho nhóm: danh sách có lọc, gửi/sửa/xóa (mentor được phân công). Logic: useFeedbackTab, useFeedbackForm.

const STATUS = {
  submitted: { label: "Đã gửi", tone: "blue" },
  acknowledged: { label: "Đã xác nhận", tone: "emerald" },
  follow_up_requested: { label: "Cần theo dõi", tone: "amber" },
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

function FeedbackFormModal({ open, initial, onSubmit, onClose, submitting, title }) {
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
            {submitting ? "Đang gửi..." : "Gửi phản hồi"}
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
          <Field label="Vướng mắc" error={form.errors.blockers}>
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

export default function FeedbackPanel({ groupId, isMentor, groupDetail }) {
  const f = useFeedbackTab({ groupId, isMentor, groupDetail });
  const [expanded, setExpanded] = useState(null);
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
            return (
              <li key={id} className="px-5 py-4">
                <div className="flex items-start gap-3">
                  <Avatar name={item.mentorName} url={item.mentorAvatar} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink">{item.summary}</p>
                      <Badge tone={st.tone}>{st.label}</Badge>
                      {cat && <Badge tone="violet">{CATEGORY[cat]}</Badge>}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-faint dark:text-ink-faint">
                      <span>{item.mentorName}</span>
                      <span>{timeAgoFrom(item.createdAt)}</span>
                      <Stars value={item.rating} />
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
                    <button type="button" onClick={() => setExpanded(open ? null : id)} className="mt-2 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
                      {open ? "Thu gọn" : "Xem chi tiết"}
                    </button>
                  </div>
                  {f.canSendFeedback && (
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

      <FeedbackFormModal open={f.sendOpen} title="Gửi phản hồi cho nhóm" onSubmit={f.sendFeedback} onClose={f.closeSend} submitting={f.submitting} />
      <FeedbackFormModal open={Boolean(f.editingFeedback)} initial={f.editingFeedback} title="Sửa phản hồi" onSubmit={f.updateFeedback} onClose={f.closeEdit} submitting={f.submitting} />
    </section>
  );
}
