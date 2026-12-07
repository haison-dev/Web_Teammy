import { Link } from "react-router-dom";
import { Flag } from "lucide-react";
import SessionCard from "@/features/schedule/components/SessionCard";
import { useMySchedule } from "@/features/schedule/hooks/useMySchedule";
import { UPCOMING_DAYS } from "@/features/schedule/utils/scheduleUtils";

// Thẻ "Buổi sắp tới" ở trang chủ: buổi review hoặc bảo vệ trong vài ngày tới. Không có buổi thì không hiện gì.
// to: đường dẫn trang lịch đồ án của vai trò.
export default function UpcomingSchedule({ to, showGroup = false, className = "" }) {
  const { soonSessions } = useMySchedule();
  if (soonSessions.length === 0) return null;

  return (
    <section className={`card-raised p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-[15px] font-bold text-ink">
          <Flag size={17} className="text-brand-600 dark:text-brand-300" /> Buổi review, bảo vệ sắp tới
        </h2>
        <Link to={to} className="text-sm font-semibold text-ink-soft hover:text-ink hover:underline">Xem lịch đồ án</Link>
      </div>
      <p className="mt-1 text-xs text-ink-faint">Trong {UPCOMING_DAYS} ngày tới.</p>
      <div className="mt-3 space-y-2.5">
        {soonSessions.slice(0, 3).map((session) => <SessionCard key={session.sessionId} session={session} showGroup={showGroup} />)}
      </div>
    </section>
  );
}
