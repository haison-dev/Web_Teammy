import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { recruitmentPostApi } from "@/features/posts/api/recruitmentPostApi";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

/**
 * Chi tiết bài tuyển (modal): tải bài theo id khi mở, mỗi id chỉ tải một lần cho tới khi đóng.
 * memberList gồm trưởng nhóm (isLeader) và thành viên.
 */
export const useRecruitmentPostDetail = ({ open, postId }) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [post, setPost] = useState(null);
  const lastFetchedRef = useRef(null);

  useEffect(() => {
    if (!open || !postId) {
      if (!open) lastFetchedRef.current = null;
      return undefined;
    }
    if (lastFetchedRef.current === postId) return undefined;
    lastFetchedRef.current = postId;
    let mounted = true;
    setLoading(true);
    recruitmentPostApi
      .getById(postId)
      .then((res) => mounted && setPost(res.data))
      .catch(() => setPost(null))
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [open, postId]);

  const group = post?.group;
  const description = post?.description || group?.description || "";
  return {
    loading,
    post,
    title: post?.title || group?.name || t("groupDetail") || "Group Detail",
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
