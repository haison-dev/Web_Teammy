import { Star } from "lucide-react";
import { useRequestDetail } from "@/features/requests/hooks/useRequestDetail";
import { useReviewForm } from "@/features/requests/hooks/useReviewForm";
import SubmissionCard from "@/features/requests/components/SubmissionCard";
import Modal, { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/shared/components/Modal";
import { Field } from "@/shared/components/admin/AdminUi";
import { FIELD_CLASS } from "@/shared/components/admin/adminStyles";

const DECISIONS = [
  { value: "approved", label: "Đạt", hint: "Hoàn thành yêu cầu", active: "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40" },
  { value: "changes_requested", label: "Cần sửa", hint: "Nhóm sửa rồi nộp lại", active: "border-rose-500 bg-rose-50 dark:bg-rose-950/40" },
];

// Mentor xem đúng lần nộp đang chờ duyệt rồi chọn Đạt hoặc Cần sửa.
export default function ReviewModal({ groupId, request, onClose }) {
  const d = useRequestDetail(groupId, request.requestId);
  const f = useReviewForm({ groupId, request, submission: d.pending, onDone: onClose });
  const { form } = f;
  return (
    <Modal
      open
      onClose={f.submitting ? undefined : f.close}
      title="Duyệt bài nộp"
      description={request.title}
      size="max-w-2xl"
      footer={
        <>
          <button type="button" onClick={f.close} disabled={f.submitting} className={BUTTON_SECONDARY}>Hủy</button>
          <button type="button" onClick={f.submit} disabled={f.submitting || !d.pending} className={BUTTON_PRIMARY}>{f.submitting ? "Đang lưu..." : "Gửi kết quả"}</button>
        </>
      }
    >
      <div className="space-y-4">
        {d.loading ? (
          <p className="text-sm text-ink-faint">Đang tải bài nộp...</p>
        ) : d.pending ? (
          <SubmissionCard submission={d.pending} onDownload={d.downloadFile} hideReview />
        ) : (
          <p className="text-sm text-ink-faint">Không có bài nộp nào đang chờ duyệt.</p>
        )}

        <Field label="Kết quả" error={form.errors.decision}>
          <div className="grid gap-3 sm:grid-cols-2">
            {DECISIONS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => form.setFieldValue("decision", item.value)}
                className={`rounded-xl border-2 px-4 py-3 text-left transition ${form.values.decision === item.value ? item.active : "border-line hover:bg-sunken"}`}
              >
                <p className="font-semibold text-ink">{item.label}</p>
                <p className="text-xs text-ink-faint">{item.hint}</p>
              </button>
            ))}
          </div>
        </Field>
        <Field label={form.values.decision === "changes_requested" ? "Cần sửa những gì?" : "Nhận xét (không bắt buộc)"} error={form.errors.comment}>
          <textarea rows={4} className={FIELD_CLASS} {...form.bind("comment")} />
        </Field>
        <Field label="Chấm điểm (không bắt buộc)">
          <span className="flex items-center gap-1" onMouseLeave={() => f.setHoverRating(0)}>
            {[1, 2, 3, 4, 5].map((i) => (
              <button key={i} type="button" aria-label={`${i} sao`} onMouseEnter={() => f.setHoverRating(i)} onClick={() => f.setRating(i)} className="text-amber-500">
                <Star size={24} className={i <= f.displayRating ? "fill-current" : "text-ink-faint dark:text-ink-soft"} />
              </button>
            ))}
          </span>
        </Field>
      </div>
    </Modal>
  );
}
