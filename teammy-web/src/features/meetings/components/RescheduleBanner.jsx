import { ArrowRightLeft } from "lucide-react";
import { formatMeetingTime } from "@/features/meetings/utils/meetingUtils";

// Dải nhắc khi đang dời lịch: người dùng chọn ô rảnh mới trên bảng tuần (chuyển tuần được).
export default function RescheduleBanner({ actions }) {
  const meeting = actions.rescheduling;
  if (!meeting) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
      <p className="flex items-center gap-2">
        <ArrowRightLeft size={16} className="shrink-0" />
        <span>
          Đang dời lịch <strong>{meeting.topic}</strong> ({formatMeetingTime(meeting)}). Bấm vào một ô rảnh để chọn giờ mới.
        </span>
      </p>
      <button type="button" className="btn-outline px-3 py-1.5 text-xs" onClick={actions.stopReschedule}>
        Thôi, giữ lịch cũ
      </button>
    </div>
  );
}
