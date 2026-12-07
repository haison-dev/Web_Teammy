import { CalendarClock, MapPin, Pencil, Trash2, UserRound } from "lucide-react";
import Badge from "@/shared/components/ui/Badge";
import { countdownLabel } from "@/shared/utils/countdown";
import { MILESTONE_KINDS, formatSessionTime, isUpcomingSession } from "@/features/schedule/utils/scheduleUtils";

// Một buổi review hoặc bảo vệ. Buổi bảo vệ không bao giờ có giảng viên (Teammy không lưu hội đồng).
// showMilestone: hiện tên mốc; onEdit/onDelete: chỉ truyền khi người xem được sửa.
export default function SessionCard({ session, showMilestone = true, showGroup = true, onEdit, onDelete }) {
  const kind = MILESTONE_KINDS[session.kind] ?? MILESTONE_KINDS.review;
  const soon = isUpcomingSession(session, 1);
  const past = new Date(session.endUtc) <= Date.now();

  return (
    <article className={`rounded-2xl border p-4 ${soon ? "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10" : "border-line bg-sunken"} ${past ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={kind.tone}>{kind.label}</Badge>
        {showMilestone && <span className="font-semibold text-ink">{session.milestoneName}</span>}
        {!past && <Badge tone={soon ? "amber" : "neutral"} className="ml-auto">{countdownLabel(session.startUtc)}</Badge>}
        {past && <Badge className="ml-auto">Đã diễn ra</Badge>}
      </div>
      {showGroup && <p className="mt-2 font-semibold text-ink">Nhóm {session.groupName}</p>}
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
        <span className="inline-flex items-center gap-1.5"><CalendarClock size={14} /> {formatSessionTime(session)}</span>
        <span className="inline-flex items-center gap-1.5"><MapPin size={14} /> Phòng {session.room}</span>
      </div>
      {session.lecturers.length > 0 && (
        <p className="mt-1.5 inline-flex items-start gap-1.5 text-sm text-ink-soft">
          <UserRound size={14} className="mt-0.5 shrink-0" /> {session.lecturers.map((l) => l.displayName).join(", ")}
        </p>
      )}
      {session.note && <p className="mt-1.5 whitespace-pre-line text-sm text-ink-soft">{session.note}</p>}
      {(onEdit || onDelete) && !past && (
        <div className="mt-3 flex justify-end gap-2">
          {onEdit && <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => onEdit(session)}><Pencil size={13} /> Sửa</button>}
          {onDelete && <button type="button" className="btn-ghost px-3 py-1.5 text-xs text-rose-600 dark:text-rose-400" onClick={() => onDelete(session)}><Trash2 size={13} /> Xóa</button>}
        </div>
      )}
    </article>
  );
}
