import { timeAgoFrom } from "@/shared/utils/formatUtils";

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
