import { BookOpen, CalendarPlus, MessageSquare, UserRound } from "lucide-react";
import Avatar from "@/shared/components/Avatar";
import Badge from "@/shared/components/ui/Badge";
import { formatStaffName } from "@/features/profile/utils/staffProfile";

const MAX_SKILLS = 5;
const MAX_TOPICS = 3;

// Thẻ một mentor: học vị, khoa / bộ môn, chuyên ngành, lĩnh vực chuyên môn, số nhóm đang hướng dẫn so với giới hạn, đề tài của học kỳ, nút nhắn tin.
export default function MentorCard({ mentor, onPreview, onMessage, onBook }) {
  const skills = mentor.researchAreas || [];
  const topics = mentor.topics || [];
  const slots = Array.from({ length: mentor.maxGroups || 0 }, (_, i) => i < mentor.groupCount);

  return (
    <article className="card-raised flex flex-col p-5">
      <div className="flex items-start gap-3">
        <Avatar name={mentor.displayName} url={mentor.avatarUrl} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-bold text-ink">{formatStaffName(mentor.displayName, mentor.academicTitle)}</p>
          <p className="truncate text-sm text-ink-faint">{mentor.department || mentor.majorName || "Chưa cập nhật khoa / bộ môn"}</p>
          {mentor.department && mentor.majorName && <p className="truncate text-xs text-ink-faint">Phụ trách {mentor.majorName}</p>}
        </div>
        {mentor.isAvailable ? <Badge tone="brand">Còn nhận nhóm</Badge> : <Badge>Đã đủ nhóm</Badge>}
      </div>

      {/* Số nhóm đang hướng dẫn: mỗi ô là một suất trong học kỳ */}
      <div className="mt-4 flex items-center gap-2 text-sm text-ink-soft" title="Số nhóm đang hướng dẫn trong học kỳ">
        <span className="flex gap-1">
          {slots.map((taken, i) => (
            <span key={i} className={`h-2 w-6 rounded-full ${taken ? "bg-brand-500" : "bg-sunken"}`} />
          ))}
        </span>
        <span>
          {mentor.groupCount}/{mentor.maxGroups} nhóm
        </span>
      </div>

      {skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {skills.slice(0, MAX_SKILLS).map((skill) => (
            <span key={skill} className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
              {skill}
            </span>
          ))}
          {skills.length > MAX_SKILLS && <span className="px-1 text-xs text-ink-faint">+{skills.length - MAX_SKILLS}</span>}
        </div>
      )}

      <div className="mt-4 flex-1">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-faint">
          <BookOpen size={12} /> Đề tài học kỳ này
        </p>
        {topics.length === 0 ? (
          <p className="mt-1.5 text-sm text-ink-faint">Chưa có đề tài.</p>
        ) : (
          <ul className="mt-1.5 space-y-1">
            {topics.slice(0, MAX_TOPICS).map((topic) => (
              <li key={topic.topicId} className="flex items-center gap-2 text-sm text-ink">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${topic.status === "open" ? "bg-emerald-500" : "bg-ink-faint"}`} />
                <span className="truncate">{topic.title}</span>
              </li>
            ))}
            {topics.length > MAX_TOPICS && <li className="text-xs text-ink-faint">và {topics.length - MAX_TOPICS} đề tài khác</li>}
          </ul>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onPreview(mentor)} className="btn-ghost px-3 py-2 text-sm">
          <UserRound size={15} /> Xem hồ sơ
        </button>
        <button type="button" onClick={() => onMessage(mentor)} className="btn-primary px-3 py-2 text-sm">
          <MessageSquare size={15} /> Nhắn tin
        </button>
        {onBook && (
          <button type="button" onClick={() => onBook(mentor)} className="btn-outline col-span-2 px-3 py-2 text-sm">
            <CalendarPlus size={15} /> Đặt lịch hẹn
          </button>
        )}
      </div>
    </article>
  );
}
