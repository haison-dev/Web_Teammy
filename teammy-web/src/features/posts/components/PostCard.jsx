import { useState } from "react";
import { CalendarClock, MoreHorizontal, Pencil, Send, Trash2, UserPlus, Users } from "lucide-react";
import { getProfilePostInfo } from "@/features/posts/hooks/usePostDetails";
import { timeAgoFrom, toArrayPositions, toArraySkills } from "@/shared/utils/formatUtils";
import { useClickOutside } from "@/shared/hooks/useClickOutside";

// Một bài trên diễn đàn, phong cách Threads: avatar bên trái, tên + thời gian, nội dung, thẻ, hàng hành động.
// Dùng cho cả bài tuyển của nhóm (type "group_hiring") và bài giới thiệu cá nhân ("individual"). Logic: useForum.

const APPLICATION_LABELS = {
  pending: { text: "Đang chờ duyệt", className: "border-amber-300 text-amber-800 dark:border-amber-800 dark:text-amber-300" },
  accepted: { text: "Đã được nhận", className: "border-emerald-300 text-emerald-800 dark:border-emerald-800 dark:text-emerald-300" },
  approved: { text: "Đã được nhận", className: "border-emerald-300 text-emerald-800 dark:border-emerald-800 dark:text-emerald-300" },
  rejected: { text: "Không được chọn", className: "border-slate-300 text-slate-500 dark:border-slate-700 dark:text-slate-400" },
};

const toList = (value) =>
  (Array.isArray(value) ? value : String(value || "").split(","))
    .map((s) => String(s).trim())
    .filter(Boolean);

function Avatar({ name, url, onClick }) {
  const initials = (name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <button type="button" onClick={onClick} className="shrink-0" aria-label={`Xem hồ sơ ${name}`}>
      {url ? (
        <img src={url} alt="" className="h-10 w-10 rounded-full object-cover" />
      ) : (
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
          {initials}
        </span>
      )}
    </button>
  );
}

/** Nút trong hàng hành động: biểu tượng + chữ, không viền như Threads. */
function ActionButton({ icon, children, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
    >
      {icon}
      {children}
    </button>
  );
}

function OwnerMenu({ onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false), open);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Tùy chọn bài viết"
        onClick={() => setOpen((v) => !v)}
        className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-44 rounded-2xl border border-slate-200 bg-white p-1.5 text-sm dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Chỉnh sửa <Pencil size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
          >
            Xóa bài <Trash2 size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

/** Nội dung dài thì thu gọn, bấm "Xem thêm" để mở. */
function PostBody({ text }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return null;
  const isLong = text.length > 280 || text.split("\n").length > 5;
  return (
    <div className="mt-1.5 text-[15px] leading-6 text-slate-800 dark:text-slate-200">
      <p className={`whitespace-pre-line ${!expanded && isLong ? "line-clamp-5" : ""}`}>{text}</p>
      {isLong && (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 text-sm font-medium text-slate-500 hover:underline dark:text-slate-400">
          {expanded ? "Thu gọn" : "Xem thêm"}
        </button>
      )}
    </div>
  );
}


export default function PostCard({ post, forum, currentUserId }) {
  const isGroupPost = post.type === "group_hiring";

  // Thông tin chung cho hai loại bài.
  let author;
  if (isGroupPost) {
    author = {
      name: post.groupName || post.group?.name || "Nhóm",
      subtitle: post.majorName || post.major?.majorName || post.group?.major?.majorName || "",
      avatarUrl: null,
      // Trưởng nhóm của nhóm đăng bài mới được sửa/xóa.
      isOwner: forum.userRole === "leader" && forum.membership.groupId && forum.membership.groupId === post.groupId,
      onProfile: undefined,
    };
  } else {
    const info = getProfilePostInfo(post, currentUserId);
    author = {
      name: info.name || "Sinh viên",
      subtitle: info.majorName,
      avatarUrl: info.avatarUrl,
      isOwner: info.isOwner,
      onProfile: () => forum.goProfile(info.authorId),
    };
  }

  const positions = isGroupPost ? toArrayPositions(post) : [];
  // Kỹ năng của bài cá nhân có thể là CSV hoặc chuỗi JSON.
  const skills = isGroupPost ? toList(post.required_skills || post.requiredSkills) : toArraySkills(post);
  const status = APPLICATION_LABELS[String(post.myApplicationStatus || (post.hasApplied ? "pending" : "")).toLowerCase()];
  const deadline = post.applicationDeadline ? new Date(post.applicationDeadline) : null;
  const maxMembers = post.group?.maxMembers;

  return (
    <article className="flex gap-3 px-5 py-5 sm:px-6">
      <div className="flex flex-col items-center">
        <Avatar name={author.name} url={author.avatarUrl} onClick={author.onProfile} />
      </div>

      <div className="min-w-0 flex-1">
        {/* Tên, chuyên ngành, thời gian, menu */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <button
                type="button"
                onClick={author.onProfile}
                className={`truncate font-semibold text-slate-900 dark:text-slate-100 ${author.onProfile ? "hover:underline" : "cursor-default"}`}
              >
                {author.name}
              </button>
              <span className="text-sm text-slate-400 dark:text-slate-500">{timeAgoFrom(post.createdAt)}</span>
            </div>
            {author.subtitle && <p className="truncate text-sm text-slate-500 dark:text-slate-400">{author.subtitle}</p>}
          </div>
          {author.isOwner && (
            <OwnerMenu
              onEdit={() => (isGroupPost ? forum.openEditRecruitment(post) : forum.openEditProfile(post))}
              onDelete={() => (isGroupPost ? forum.deleteRecruitmentPost(post.id) : forum.deleteProfilePost(post.id))}
            />
          )}
        </div>

        {/* Nội dung */}
        {post.title && <h3 className="mt-2 font-semibold leading-snug text-slate-900 dark:text-slate-100">{post.title}</h3>}
        <PostBody text={post.description} />

        {/* Vị trí cần tuyển */}
        {positions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Cần tuyển</span>
            {positions.map((p) => (
              <span key={p} className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200">
                {p}
              </span>
            ))}
          </div>
        )}

        {/* Kỹ năng */}
        {skills.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {skills.map((s) => (
              <span key={s} className="rounded-full border border-slate-200 px-2.5 py-0.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
                #{s}
              </span>
            ))}
          </div>
        )}

        {/* Thông tin phụ của bài tuyển */}
        {isGroupPost && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Users size={14} />
              {post.currentMembers ?? 0}
              {maxMembers ? `/${maxMembers}` : ""} thành viên
            </span>
            {deadline && !Number.isNaN(deadline.getTime()) && (
              <span className="flex items-center gap-1.5">
                <CalendarClock size={14} />
                Hạn {deadline.toLocaleDateString("vi-VN")}
              </span>
            )}
            {post.applicationsCount > 0 && <span>{post.applicationsCount} lượt ứng tuyển</span>}
          </div>
        )}

        {/* Hàng hành động */}
        <div className="-ml-2.5 mt-3 flex flex-wrap items-center gap-1">
          {status ? (
            <span className={`ml-2.5 rounded-full border px-3 py-1 text-xs font-medium ${status.className}`}>{status.text}</span>
          ) : isGroupPost ? (
            !author.isOwner &&
            !forum.membership.hasGroup && (
              <ActionButton icon={<Send size={18} strokeWidth={1.75} />} onClick={() => forum.openApply(post)} disabled={forum.applyLoadingId === post.id}>
                Ứng tuyển
              </ActionButton>
            )
          ) : (
            forum.userRole === "leader" &&
            !author.isOwner && (
              <ActionButton icon={<UserPlus size={18} strokeWidth={1.75} />} onClick={() => forum.invite(post.id)}>
                Mời vào nhóm
              </ActionButton>
            )
          )}
        </div>
      </div>
    </article>
  );
}
