import { ArrowRightLeft, CalendarClock, ExternalLink, MapPin, Pencil, Users, Video } from "lucide-react";
import Badge from "@/shared/components/ui/Badge";
import { MEETING_STATUS, effectiveStatus, formatMeetingTime, isActiveMeeting } from "@/features/meetings/utils/meetingUtils";

// Danh sách lịch hẹn. mentor: xác nhận / từ chối / sửa / dời / hủy. canManage (trưởng nhóm): sửa / dời / hủy.
// Lịch đã qua giờ kết thúc hiện "Đã xong" (hoặc "Quá hạn" nếu chưa được xác nhận) và không còn nút thao tác.
export default function MeetingList({ meetings, actions, mentor = false, canManage = false, emptyText = "Chưa có lịch hẹn nào trong tuần này." }) {
  if (meetings.length === 0) return <p className="text-sm text-ink-faint">{emptyText}</p>;

  return (
    <ul className="space-y-3">
      {meetings.map((meeting) => {
        const status = effectiveStatus(meeting);
        const badge = MEETING_STATUS[status];
        const actionable = (mentor || canManage) && isActiveMeeting(meeting) && status === meeting.status;
        const online = meeting.meetingType === "online";
        return (
          <li key={meeting.bookingId} className="card-raised p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 font-semibold leading-snug text-ink">{meeting.topic}</p>
              <Badge tone={badge.tone}>{badge.label}</Badge>
            </div>
            <div className="mt-2 space-y-1 text-sm text-ink-soft">
              <p className="flex items-center gap-2">
                <CalendarClock size={14} className="shrink-0" /> {formatMeetingTime(meeting)}
              </p>
              <p className="flex items-center gap-2">
                <Users size={14} className="shrink-0" /> {mentor ? `Nhóm ${meeting.groupName}` : `Mentor ${meeting.mentorName}`}
              </p>
              <p className="flex items-center gap-2">
                {online ? <Video size={14} className="shrink-0" /> : <MapPin size={14} className="shrink-0" />}
                {online ? (
                  <a href={meeting.meetingLink} target="_blank" rel="noreferrer" title={meeting.meetingLink} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline dark:text-brand-300">
                    Mở link họp <ExternalLink size={12} />
                  </a>
                ) : (
                  <span className="min-w-0 truncate">{meeting.location}</span>
                )}
              </p>
            </div>
            {actionable && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                {mentor && meeting.status === "pending" && (
                  <>
                    <button type="button" className="btn-primary px-3 py-1.5 text-xs" onClick={() => actions.respond("confirm", meeting)}>
                      Xác nhận
                    </button>
                    <button type="button" className="btn-outline px-3 py-1.5 text-xs text-rose-600 dark:text-rose-400" onClick={() => actions.respond("reject", meeting)}>
                      Từ chối
                    </button>
                  </>
                )}
                <div className="ml-auto flex items-center gap-1">
                  <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={() => actions.startReschedule(meeting)}>
                    <ArrowRightLeft size={13} /> Dời lịch
                  </button>
                  <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={() => actions.openEdit(meeting)}>
                    <Pencil size={13} /> Sửa
                  </button>
                  {!(mentor && meeting.status === "pending") && (
                    <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400" onClick={() => actions.respond("cancel", meeting)}>
                      Hủy lịch
                    </button>
                  )}
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
