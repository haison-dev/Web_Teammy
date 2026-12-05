import { useQuery } from "@tanstack/react-query";
import { moderationQueries } from "@/features/posts/api/moderationQueries";
import PostReportDialog from "@/features/posts/components/PostReportDialog";
import { usePostReport } from "@/features/posts/hooks/usePostReport";
import { usePermission } from "@/features/auth/hooks/usePermission";
import Avatar from "@/shared/components/Avatar";
import { useState } from "react";
import { Briefcase, CalendarClock, Crown, Flag, Megaphone, MoreHorizontal, Pencil, Send, Sparkles, Trash2, UserPlus, UserSearch, Users } from "lucide-react";
import { getProfilePostInfo } from "@/features/posts/hooks/usePostDetails";
import { timeAgoFrom, toArrayPositions, toArraySkills } from "@/shared/utils/formatUtils";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import MatchBadge from "@/features/matching/components/MatchBadge";

// Một bài trên diễn đàn, phong cách Threads: avatar bên trái, tên + thời gian, nội dung, thẻ, hàng hành động.
// Dùng cho cả bài tuyển của nhóm (type "group_hiring") và bài giới thiệu cá nhân ("individual"). Logic: useForum.

const APPLICATION_LABELS = {
  pending: { text: "Đang chờ duyệt", className: "border border-amber-300 text-amber-800 dark:border-amber-800 dark:text-amber-300" },
  accepted: { text: "Đã được nhận", className: "border border-emerald-300 text-emerald-800 dark:border-emerald-800 dark:text-emerald-300" },
  approved: { text: "Đã được nhận", className: "border border-emerald-300 text-emerald-800 dark:border-emerald-800 dark:text-emerald-300" },
  rejected: { text: "Không được chọn", className: "border border-line-strong text-ink-faint dark:text-ink-faint" },
  withdrawn: { text: "Đã rút đơn", className: "border border-line-strong text-ink-faint" },
};

const toList = (value) =>
  (Array.isArray(value) ? value : String(value || "").split(","))
    .map((s) => String(s).trim())
    .filter(Boolean);

function PostAvatar({ name, url, onClick, group }) {
  return (
    <button type="button" onClick={onClick} className="shrink-0" aria-label={`Xem hồ sơ ${name}`}>
      {group ? (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-500 text-white dark:bg-brand-500">
          <Users size={20} />
        </span>
      ) : (
        <Avatar name={name} url={url} size="lg" />
      )}
    </button>
  );
}

/** Nút trong hàng hành động: biểu tượng + chữ, không viền như Threads. */
function ActionButton({ icon, children, onClick, disabled, primary }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${primary ? "btn-primary" : "btn-outline"} px-4 py-1.5 text-sm`}
    >
      {icon}
      {children}
    </button>
  );
}

const MENU_ITEM = "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left font-medium hover:bg-sunken disabled:cursor-default disabled:opacity-60";

/** Menu kebab của bài: chủ bài được sửa/xóa, người khác được báo cáo. Mục nào không có callback thì ẩn. */
function PostMenu({ onEdit, onDelete, onReport, reported }) {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false), open);
  const run = (action) => () => {
    setOpen(false);
    action();
  };
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Tùy chọn bài viết"
        onClick={() => setOpen((v) => !v)}
        className="rounded-full p-1.5 text-ink-faint hover:bg-sunken hover:text-ink dark:text-ink-faint"
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-48 rounded-2xl border border-line bg-surface p-1.5 text-sm">
          {onEdit && (
            <button type="button" onClick={run(onEdit)} className={`${MENU_ITEM} text-ink`}>
              Chỉnh sửa <Pencil size={15} />
            </button>
          )}
          {onDelete && (
            <button type="button" onClick={run(onDelete)} className={`${MENU_ITEM} text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50`}>
              Xóa bài <Trash2 size={15} />
            </button>
          )}
          {onReport && (
            <button type="button" disabled={reported} onClick={run(onReport)} className={`${MENU_ITEM} text-ink`}>
              {reported ? "Đã báo cáo" : "Báo cáo bài này"} <Flag size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Người đăng và các thành viên của nhóm đăng bài tuyển; bấm tên để xem hồ sơ. */
function GroupPeople({ group, onProfile }) {
  const leader = group?.leader;
  const members = group?.members ?? [];
  if (!leader && members.length === 0) return null;
  const chip = (person, isLeader) => (
    <button
      key={person.userId}
      type="button"
      onClick={() => onProfile(person.userId)}
      className="flex items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pl-0.5 pr-2.5 text-xs font-medium text-ink hover:bg-sunken"
    >
      <Avatar name={person.displayName} url={person.avatarUrl} size="xs" />
      {person.displayName}
      {isLeader && <Crown size={12} className="text-amber-500" aria-label="Trưởng nhóm" />}
    </button>
  );
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-bold uppercase tracking-wider text-ink-faint">Thành viên</span>
      {leader && chip(leader, true)}
      {members.filter((m) => m.userId !== leader?.userId).map((m) => chip(m, false))}
    </div>
  );
}

/** Nội dung dài thì thu gọn, bấm "Xem thêm" để mở. */
function PostBody({ text }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return null;
  const isLong = text.length > 280 || text.split("\n").length > 5;
  return (
    <div className="mt-1.5 text-[15px] leading-6 text-ink">
      <p className={`whitespace-pre-line ${!expanded && isLong ? "line-clamp-5" : ""}`}>{text}</p>
      {isLong && (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 text-sm font-medium text-ink-faint hover:underline dark:text-ink-faint">
          {expanded ? "Thu gọn" : "Xem thêm"}
        </button>
      )}
    </div>
  );
}


export default function PostCard({ post, forum, currentUserId }) {
  const isGroupPost = post.type === "group_hiring";
  const canReport = usePermission("posts.report");
  const report = usePostReport(post.id);

  // Thông tin chung cho hai loại bài.
  let author;
  if (isGroupPost) {
    author = {
      name: post.groupName || post.group?.name || "Nhóm",
      subtitle: post.majorName || post.major?.majorName || post.group?.major?.majorName || "",
      postedBy: post.group?.leader?.displayName || "",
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
      match: forum.candidateMatchFor(info.authorId),
    };
  }

  const removal = useQuery({ ...moderationQueries.removal(post.id), enabled: Boolean(author.isOwner && post.status === "removed") });
  const positions = isGroupPost ? toArrayPositions(post) : [];
  // Kỹ năng của bài cá nhân có thể là CSV hoặc chuỗi JSON.
  const skills = isGroupPost ? toList(post.skills || post.required_skills || post.requiredSkills) : toArraySkills(post);
  const applicationStatus = String(post.myApplicationStatus || (post.hasApplied ? "pending" : "")).toLowerCase();
  const status = APPLICATION_LABELS[applicationStatus];
  const deadline = post.applicationDeadline ? new Date(post.applicationDeadline) : null;
  const maxMembers = post.group?.maxMembers;

  return (
    <article className={`flex gap-3 px-5 py-5 transition-colors hover:bg-sunken sm:px-6 ${isGroupPost ? "" : ""}`}>
      <div className="flex flex-col items-center">
        <PostAvatar name={author.name} url={author.avatarUrl} onClick={author.onProfile} group={isGroupPost} />
      </div>

      <div className="min-w-0 flex-1">
        {/* Tên, chuyên ngành, thời gian, menu */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <button
                type="button"
                onClick={author.onProfile}
                className={`truncate font-semibold text-ink ${author.onProfile ? "hover:underline" : "cursor-default"}`}
              >
                {author.name}
              </button>
              <span
                className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                  isGroupPost ? "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300" : "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300"
                }`}
              >
                {isGroupPost ? <Megaphone size={11} /> : <UserSearch size={11} />}
                {isGroupPost ? "Tuyển thành viên" : "Tìm nhóm"}
              </span>
              <span className="text-sm text-ink-faint dark:text-ink-faint">{timeAgoFrom(post.createdAt)}</span>
              <MatchBadge match={author.match} />
            </div>
            {author.subtitle && <p className="truncate text-sm font-medium text-emerald-700 dark:text-emerald-400">{author.subtitle}</p>}
            {author.postedBy && <p className="truncate text-sm text-ink-soft">Đăng bởi {author.postedBy} · Trưởng nhóm</p>}
          </div>
          {post.status !== "removed" && (author.isOwner || canReport) && (
            <PostMenu
              onEdit={author.isOwner ? () => (isGroupPost ? forum.openEditRecruitment(post) : forum.openEditProfile(post)) : undefined}
              onDelete={author.isOwner ? () => (isGroupPost ? forum.deleteRecruitmentPost(post.id) : forum.deleteProfilePost(post.id)) : undefined}
              onReport={!author.isOwner && canReport ? () => report.setOpen(true) : undefined}
              reported={report.reported}
            />
          )}
        </div>

        {/* Nội dung */}
        {post.title && <h3 className="mt-2 font-display text-lg font-bold leading-snug text-ink">{post.title}</h3>}
        <PostBody text={post.description} />
        {post.status === "removed" && <p className="mt-2 text-sm text-rose-700 dark:text-rose-300">Bài đã bị gỡ{removal.data ? ` · ${removal.data}` : ""}</p>}

        {/* Vị trí cần tuyển */}
        {positions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
              <Briefcase size={13} /> Cần tuyển
            </span>
            {positions.map((p) => (
              <span key={p} className="rounded-full border border-brand-200 bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-300">
                {p}
              </span>
            ))}
          </div>
        )}

        {/* Kỹ năng */}
        {skills.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {skills.map((s) => (
              <span key={s} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
                #{s}
              </span>
            ))}
          </div>
        )}

        {isGroupPost && <GroupPeople group={post.group} onProfile={forum.goProfile} />}

        {/* Thông tin phụ của bài tuyển */}
        {isGroupPost && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              <Users size={14} />
              {post.currentMembers ?? 0}
              {maxMembers ? `/${maxMembers}` : ""} thành viên
            </span>
            {deadline && !Number.isNaN(deadline.getTime()) && (
              <span className="flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                <CalendarClock size={14} />
                Hạn {deadline.toLocaleDateString("vi-VN")}
              </span>
            )}
            {post.applicationsCount > 0 && (
              <span className="flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-ink-soft dark:text-ink-faint">
                <Sparkles size={14} /> {post.applicationsCount} lượt ứng tuyển
              </span>
            )}
          </div>
        )}

        {/* Hàng hành động */}
        <div className="mt-4 flex flex-wrap items-center gap-1">
          {post.status !== "removed" && status && (
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${status.className}`}>{status.text}</span>
          )}
          {isGroupPost && post.status !== "removed" && applicationStatus === "pending" && post.myApplicationId && (
            <ActionButton onClick={() => forum.withdrawApplication(post)} disabled={Boolean(forum.withdrawingId)}>
              Rút đơn
            </ActionButton>
          )}
          {post.status === "removed" || (status && applicationStatus !== "withdrawn") ? null : isGroupPost ? (
            !author.isOwner &&
            !forum.membership.hasGroup && (
              <ActionButton primary icon={<Send size={16} />} onClick={() => forum.openApply(post)} disabled={forum.applyLoadingId === post.id}>
                Ứng tuyển
              </ActionButton>
            )
          ) : (
            forum.userRole === "leader" &&
            !author.isOwner && (
              <ActionButton icon={<UserPlus size={16} />} onClick={() => forum.invite(post.id)}>
                Mời vào nhóm
              </ActionButton>
            )
          )}
        </div>
      </div>
      <PostReportDialog post={post} report={report} />
    </article>
  );
}
