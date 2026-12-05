import Avatar from "@/shared/components/Avatar";
import { Check, Clock, Users } from "lucide-react";
import MatchBadge from "@/features/matching/components/MatchBadge";

// Thẻ đề tài trên trang Đề tài: chuyên ngành, tên, mô tả ngắn, kỹ năng, mentor và nút hành động.
// selection: kết quả getSelectionState(topic) của useDiscoverTopics.


/** Nút chọn đề tài và lý do không chọn được. */
export function TopicSelectButton({ selection, hasGroupTopic, onSelect, className = "" }) {
  let disabledReason = null;
  if (hasGroupTopic) disabledReason = "Nhóm đã có đề tài";
  else if (selection.hasPendingInvitation) disabledReason = "Đang chờ mentor duyệt";
  else if (selection.groupHasAnyPending) disabledReason = "Nhóm đang chờ duyệt đề tài khác";
  else if (!selection.isOpen) disabledReason = "Đề tài đã đóng";

  if (disabledReason) {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full bg-sunken px-3.5 py-1.5 text-sm text-ink-faint ${className}`}>
        {selection.hasPendingInvitation && <Clock size={14} />}
        {disabledReason}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`btn-primary px-4 py-1.5 text-sm ${className}`}
    >
      <Check aria-hidden="true" size={15} />
      Chọn đề tài
    </button>
  );
}

export default function TopicCard({ topic, tone, selection, hasGroupTopic, canChoose, match, onOpen, onSelect }) {
  const skills = topic.topicSkills || [];
  const mentors = topic.mentorsRaw || [];
  const selecting = selection.otherGroupsSelecting.length;

  return (
    <article className="card-raised flex flex-col p-5 transition-shadow hover:shadow-pop">
      <div className="flex items-center justify-between gap-3">
        <span className={`truncate rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone}`}>{topic.domain}</span>
        {selecting > 0 && (
          <span className="flex shrink-0 items-center gap-1 text-xs text-ink-faint">
            <Users size={13} />
            {selecting} nhóm đang chọn
          </span>
        )}
        <MatchBadge match={match} className="ml-auto shrink-0" />
      </div>

      <h3 className="mt-3 font-display text-[17px] font-bold leading-snug text-ink">
        <button type="button" onClick={onOpen} className="text-left hover:text-brand-600">
          {topic.title}
        </button>
      </h3>
      <p className="mt-2 line-clamp-3 text-sm leading-6 text-ink-soft">{topic.description || "Chưa có mô tả."}</p>

      {skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {skills.slice(0, 5).map((s) => (
            <span key={s} className="rounded-full bg-sunken px-2.5 py-0.5 text-xs text-ink-soft">
              #{s}
            </span>
          ))}
          {skills.length > 5 && <span className="px-1 text-xs text-ink-faint">+{skills.length - 5}</span>}
        </div>
      )}

      {/* Đẩy phần mentor và nút xuống đáy thẻ để các thẻ cùng hàng thẳng nhau */}
      <div className="mt-auto pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {mentors.length > 0 ? (
            <>
              <div className="flex -space-x-2">
                {mentors.slice(0, 3).map((m) => (
                  <Avatar key={m.mentorId || m.mentorName} name={m.mentorName || m.name} size="sm" className="ring-2 ring-surface" />
                ))}
              </div>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-medium text-ink">{topic.mentor}</p>
                <p className="text-xs text-ink-faint">Mentor{mentors.length > 1 ? ` · +${mentors.length - 1}` : ""}</p>
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-faint">Chưa có mentor</p>
          )}
        </div>
        {canChoose ? (
          <TopicSelectButton selection={selection} hasGroupTopic={hasGroupTopic} onSelect={onSelect} className="shrink-0" />
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="btn-outline shrink-0 px-4 py-1.5 text-sm"
          >
            Chi tiết
          </button>
        )}
      </div>
      </div>
    </article>
  );
}
