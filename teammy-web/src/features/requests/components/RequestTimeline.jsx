import { useRequestDetail } from "@/features/requests/hooks/useRequestDetail";
import SubmissionCard from "@/features/requests/components/SubmissionCard";

// Tiến trình của một yêu cầu: mô tả → lần nộp 1 → nhận xét → lần nộp 2 → ... đến khi đạt.
export default function RequestTimeline({ groupId, request }) {
  const d = useRequestDetail(groupId, request.requestId);

  if (d.loading) return <p className="py-4 text-sm text-ink-faint">Đang tải tiến trình...</p>;
  return (
    <div className="mt-3 space-y-3 border-l-2 border-line pl-4">
      {request.description && <p className="whitespace-pre-line text-sm leading-6 text-ink-soft">{request.description}</p>}
      {d.submissions.length === 0 ? (
        <p className="text-sm text-ink-faint">Nhóm chưa nộp bài nào.</p>
      ) : (
        d.submissions.map((submission) => <SubmissionCard key={submission.submissionId} submission={submission} onDownload={d.downloadFile} />)
      )}
    </div>
  );
}
