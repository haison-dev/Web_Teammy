import { BookOpen, Check, Clock, Users } from "lucide-react";

// Thẻ đề tài trên trang Chủ đề: chuyên ngành, tên, mô tả ngắn, kỹ năng, mentor và nút hành động.
// selection: kết quả getSelectionState(topic) của useDiscoverTopics.


const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/** Nút chọn đề tài và lý do không chọn được. */
export function TopicSelectButton({ selection, hasGroupTopic, onSelect, className = "" }) {
  let disabledReason = null;
  if (hasGroupTopic) disabledReason = "Nhóm đã có đề tài";
  else if (selection.hasPendingInvitation) disabledReason = "Đang chờ mentor duyệt";
  else if (selection.groupHasAnyPending) disabledReason = "Nhóm đang chờ duyệt đề tài khác";
  else if (!selection.isOpen) disabledReason = "Đề tài đã đóng";

  if (disabledReason) {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400 ${className}`}>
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

export default function TopicCard({ topic, tone, selection, hasGroupTopic, canChoose, onOpen, onSelect }) {
  const skills = topic.topicSkills || [];
  const mentors = topic.mentorsRaw || [];
  const selecting = selection.otherGroupsSelecting.length;

  return (
    <article className="card-raised flex flex-col border-l-4 border-l-emerald-600 p-5 dark:border-l-emerald-500">
      <div className="flex items-center justify-between gap-3">
        <span className={`truncate rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone}`}>{topic.domain}</span>
        {selecting > 0 && (
          <span className="flex shrink-0 items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <Users size={13} />
            {selecting} nhóm đang chọn
          </span>
        )}
      </div>

      <h3 className="mt-3 font-display text-[17px] font-bold leading-snug text-slate-900 dark:text-slate-100">
        <button type="button" onClick={onOpen} className="flex items-center gap-2.5 text-left hover:underline">
          <span className="icon-tile size-8 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            <BookOpen aria-hidden="true" size={16} />
          </span>
          {topic.title}
        </button>
      </h3>
      <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600 dark:text-slate-400">{topic.description || "Chưa có mô tả."}</p>

      {skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {skills.slice(0, 5).map((s) => (
            <span key={s} className="rounded-full border border-slate-200 px-2.5 py-0.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
              #{s}
            </span>
          ))}
          {skills.length > 5 && <span className="px-1 text-xs text-slate-400">+{skills.length - 5}</span>}
        </div>
      )}

      {/* Đẩy phần mentor và nút xuống đáy thẻ để các thẻ cùng hàng thẳng nhau */}
      <div className="mt-auto pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="flex min-w-0 items-center gap-2.5">
          {mentors.length > 0 ? (
            <>
              <div className="flex -space-x-2">
                {mentors.slice(0, 3).map((m) => (
                  <span
                    key={m.mentorId || m.mentorName}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 ring-2 ring-white dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-900"
                  >
                    {initials(m.mentorName || m.name)}
                  </span>
                ))}
              </div>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{topic.mentor}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Mentor{mentors.length > 1 ? ` · +${mentors.length - 1}` : ""}</p>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">Chưa có mentor</p>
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
