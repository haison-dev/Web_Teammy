import { useQuery } from "@tanstack/react-query";
import { postQueries } from "@/features/posts/api/postQueries";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

/**
 * Chi tiết bài tuyển (modal): tải bài theo id khi mở (lưu đệm theo id; mở lại không tải lại).
 * memberList gồm trưởng nhóm (isLeader) và thành viên.
 */
export const useRecruitmentPostDetail = ({ open, postId }) => {
  const query = useQuery({ ...postQueries.recruitmentDetail(postId), enabled: Boolean(open && postId) });
  const loading = query.isLoading && Boolean(open && postId);
  const post = query.error ? null : (query.data ?? null);

  const group = post?.group;
  const description = post?.description || group?.description || "";
  return {
    loading,
    post,
    title: post?.title || group?.name || "Chi tiết nhóm",
    maxMembers: group?.maxMembers,
    currentMembers: typeof post?.currentMembers === "number" ? post.currentMembers : group?.members?.length ?? 0,
    mentor: group?.mentor || post?.mentor,
    memberList: [...(group?.leader ? [{ ...group.leader, isLeader: true }] : []), ...(group?.members || [])],
    description,
    isLongDescription: description.split("\n").length > 3 || description.length > 200,
  };
};

/** Bài tuyển: người hiện tại có phải trưởng nhóm đăng bài không. */
export const isRecruitmentPostOwner = (post, currentUserId) => {
  const leaderId = post.group?.leader?.userId || post.group?.leader?.id || post.leader?.userId || post.leader?.id || post.ownerId;
  return Boolean(currentUserId && leaderId === currentUserId);
};

/** Thông tin hiển thị của bài giới thiệu cá nhân và quyền sửa/xóa của người hiện tại. */
export const getProfilePostInfo = (post, currentUserId) => {
  const author = post.user || post.owner || post;
  const authorId = author.userId || author.id || author.user?.userId || author.user?.id || author.accountId || author.ownerId || "";
  return {
    authorId,
    name: post?.userDisplayName || post?.user?.displayName || post?.name || author?.displayName || "",
    timeAgo: post?.createdAt ? timeAgoFrom(post.createdAt) : post?.timeAgo || "",
    avatarUrl: author?.avatarUrl || post?.user?.avatarUrl || post?.ownerAvatarUrl || null,
    majorName: post?.user?.majorName || post?.major?.majorName || author?.majorName || "",
    inviteStatus: post.hasApplied ? post.myApplicationStatus || "pending" : null,
    isOwner: Boolean(currentUserId && (authorId === currentUserId || post.userId === currentUserId || post.ownerId === currentUserId)),
  };
};
