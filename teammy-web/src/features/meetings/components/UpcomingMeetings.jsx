import { Link } from "react-router-dom";
import { CalendarClock, ExternalLink, MapPin } from "lucide-react";
import Badge from "@/shared/components/ui/Badge";
import { useUpcomingMeetings } from "@/features/meetings/hooks/useUpcomingMeetings";
import { MEETING_STATUS, countdownLabel, formatMeetingTime, isSoon } from "@/features/meetings/utils/meetingUtils";

// Thẻ nhắc lịch hẹn sắp tới cho thành viên nhóm và mentor. Không có lịch thì không hiện gì.
// Lịch trong 24 giờ tới được nhấn mạnh để không bị bỏ lỡ.
export default function UpcomingMeetings({ groupId, mentor = false, className = "" }) {
  const { meetings, total } = useUpcomingMeetings({ groupId });
  if (meetings.length === 0) return null;

  return (
    <section className={`card-raised p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-[15px] font-bold text-ink">
          <CalendarClock size={17} className="text-brand-600 dark:text-brand-300" /> Lịch hẹn sắp tới
        </h2>
        {total > meetings.length && <span className="text-xs text-ink-faint">và {total - meetings.length} lịch khác</span>}
      </div>
      <ul className="mt-3 space-y-2.5">
        {meetings.map((meeting) => {
          const soon = isSoon(meeting);
          const status = MEETING_STATUS[meeting.status];
          const to = mentor ? "/mentor/schedule" : `/mentors/${meeting.mentorId}/schedule`;
          return (
            <li key={meeting.bookingId} className={`rounded-2xl border p-3.5 ${soon ? "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10" : "border-line bg-sunken"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge tone={soon ? "amber" : "neutral"}>{countdownLabel(meeting.startUtc)}</Badge>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              <p className="mt-2 font-semibold leading-snug text-ink">{meeting.topic}</p>
              <p className="mt-0.5 text-sm text-ink-soft">
                {formatMeetingTime(meeting)} · {mentor ? `Nhóm ${meeting.groupName}` : `Mentor ${meeting.mentorName}`}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {meeting.meetingType === "online" ? (
                  <a href={meeting.meetingLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline dark:text-brand-300">
                    Mở link họp <ExternalLink size={12} />
                  </a>
                ) : (
                  <span className="inline-flex min-w-0 items-center gap-1 text-ink-soft">
                    <MapPin size={13} className="shrink-0" /> <span className="truncate">{meeting.location}</span>
                  </span>
                )}
                <Link to={to} className="ml-auto font-semibold text-ink-soft hover:text-ink hover:underline">
                  Xem lịch
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
