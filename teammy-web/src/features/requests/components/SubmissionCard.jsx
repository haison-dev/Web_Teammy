import dayjs from "dayjs";
import { Download, ExternalLink, Paperclip } from "lucide-react";
import Avatar from "@/shared/components/Avatar";
import { Badge } from "@/shared/components/admin/AdminUi";
import { DECISION_LABEL } from "@/features/requests/utils/requestUtils";
import { formatFileSize } from "@/shared/utils/fileUtils";
import RatingStars from "@/features/requests/components/RatingStars";

// Một lần nộp của nhóm (ghi chú, link, tệp) kèm kết quả duyệt của mentor nếu có. Dùng ở dòng thời gian và hộp duyệt bài.
export default function SubmissionCard({ submission, onDownload, hideReview = false }) {
  const { review } = submission;
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex items-center gap-2.5">
          <Avatar name={submission.submitterName} url={submission.submitterAvatar} size="xs" />
          <p className="text-sm font-semibold text-ink">
            Lần nộp #{submission.version} · {submission.submitterName}
          </p>
          <span className="text-xs text-ink-faint">{dayjs(submission.submittedAt).format("DD/MM/YYYY HH:mm")}</span>
        </div>
        {submission.note && <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink-soft">{submission.note}</p>}
        <ul className="mt-2 space-y-1.5">
          {submission.linkUrl && (
            <li>
              <a href={submission.linkUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-all text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                <ExternalLink size={14} className="shrink-0" /> {submission.linkUrl}
              </a>
            </li>
          )}
          {submission.files.map((file) => (
            <li key={file.fileId}>
              <button type="button" onClick={() => onDownload(file)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                <Paperclip size={14} className="shrink-0" /> {file.fileName}
                <span className="font-normal text-ink-faint">({formatFileSize(file.fileSize)})</span>
                <Download size={13} className="shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {review && !hideReview && (
        <div className={`ml-6 rounded-xl border p-4 ${review.decision === "approved" ? "border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40" : "border-rose-300 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40"}`}>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={review.decision === "approved" ? "emerald" : "rose"}>{DECISION_LABEL[review.decision]}</Badge>
            <span className="text-sm font-semibold text-ink">{review.reviewerName}</span>
            <span className="text-xs text-ink-faint">{dayjs(review.reviewedAt).format("DD/MM/YYYY HH:mm")}</span>
            <RatingStars value={review.rating} />
          </div>
          {review.comment && <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink-soft">{review.comment}</p>}
        </div>
      )}
    </div>
  );
}
