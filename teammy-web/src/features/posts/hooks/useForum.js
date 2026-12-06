import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/store/authStore";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { recruitmentPostApi } from "@/features/posts/api/recruitmentPostApi";
import { profilePostApi } from "@/features/posts/api/profilePostApi";
import { postKeys } from "@/features/posts/api/postQueries";
import { matchingQueries } from "@/features/matching/api/matchingQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { useForumPosts } from "./useForumPosts";
import { useForumRealtime } from "./useForumRealtime";

const resolveUserId = (userObj = {}) =>
  userObj.userId || userObj.id || userObj.user?.userId || userObj.user?.id || userObj.accountId || userObj.ownerId || "";

/**
 * Diễn đàn (sinh viên): bài tuyển của nhóm và bài giới thiệu cá nhân, tìm kiếm (có từ khóa thì tìm theo kỹ năng
 * trên server), lọc theo chuyên ngành (majorFilter, "" là tất cả), phân trang, ứng tuyển vào nhóm, mời cá nhân vào nhóm,
 * thêm/sửa/xóa bài của mình. majorCounts và trendingSkills tính trên các bài đang mở của tab hiện tại.
 * Trạng thái ứng tuyển cập nhật realtime qua InvitationCreated / InvitationStatusChanged.
 */
export const useForum = () => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const navigate = useNavigate();
  const majorId = userInfo?.majorId;

  const queryClient = useQueryClient();
  const posts = useForumPosts();
  const updatePostEverywhere = useForumRealtime(queryClient);
  const [modal, setModal] = useState(null); // "createRecruitment" | "createProfile" | "editRecruitment" | "editProfile"
  const [editingPost, setEditingPost] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailPostId, setDetailPostId] = useState(null);
  const [applyLoadingId, setApplyLoadingId] = useState(null);
  const [withdrawingId, setWithdrawingId] = useState(null);
  const [applyPost, setApplyPost] = useState(null);

  // Nhóm của mình (để biết vai trò và nhóm còn chỗ không), dùng chung bộ đệm với các trang nhóm.
  const membershipData = useQuery(groupQueries.membership()).data;
  const membership = {
    hasGroup: !!membershipData?.hasGroup,
    groupId: membershipData?.groupId || null,
    status: membershipData?.status || null,
  };
  const myGroupDetails = useQuery(groupQueries.detail(membership.groupId)).data ?? null;

  const userRole = membership.status === "leader" ? "leader" : "individual";
  // Trưởng nhóm có bài tuyển đang mở thì mỗi bài "Tìm nhóm" hiện độ phù hợp với bài tuyển đó.
  const candidatesQuery = useQuery({ ...matchingQueries.candidates(membership.groupId), enabled: userRole === "leader" && Boolean(membership.groupId), retry: false });
  const candidateMatches = useMemo(() => new Map((candidatesQuery.data?.items ?? []).map((item) => [String(item.userId).toLowerCase(), item.match])), [candidatesQuery.data]);

  // Sau khi thêm/sửa/xóa bài: làm mới danh sách và nhóm của mình (đăng bài tuyển đổi trạng thái nhóm).
  const reload = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: postKeys.all() });
    if (membership.groupId) queryClient.invalidateQueries({ queryKey: groupKeys.detail(membership.groupId) });
  }, [queryClient, membership.groupId]);

  // Trưởng nhóm chỉ đăng bài tuyển khi nhóm chưa đủ người; người chưa có nhóm thì đăng bài cá nhân.
  const currentMembers = myGroupDetails?.currentMembers || myGroupDetails?.members?.length || 0;
  const maxMembers = myGroupDetails?.maxMembers || myGroupDetails?.capacity || 0;
  const canCreateRecruitmentPost = userRole === "leader" && (!myGroupDetails || !(maxMembers > 0 && currentMembers >= maxMembers));
  const canCreateProfilePost = userRole !== "leader" && !membership.hasGroup;

  const submitApply = async (payload /* { message } */) => {
    const id = applyPost?.id;
    if (!id) return;
    setApplyLoadingId(id);
    try {
      await groupApi.applyViaPost(id, payload);
      updatePostEverywhere(id, (item) => ({
        ...item,
        hasApplied: true,
        myApplicationStatus: "pending",
        applicationsCount: (item.applicationsCount || 0) + 1,
      }));
      notify.success("Đã gửi yêu cầu tham gia nhóm!");
      setDetailOpen(false);
      await queryClient.invalidateQueries({ queryKey: postKeys.all() });
    } catch {
      notify.error("Gửi lời mời thất bại.");
    } finally {
      setApplyLoadingId(null);
      setApplyPost(null);
    }
  };

  const withdrawApplication = async (post) => {
    if (!post?.id || !post.myApplicationId || post.myApplicationStatus !== "pending" || withdrawingId) return;
    setWithdrawingId(post.id);
    try {
      const accepted = await confirm({
        title: "Rút đơn ứng tuyển?",
        content: `Nhóm sẽ không còn thấy đơn của bạn trong danh sách chờ duyệt cho bài “${post.title}”.`,
        okText: "Rút đơn",
        cancelText: "Hủy",
        danger: true,
      });
      if (!accepted) return;
      await recruitmentPostApi.withdrawApplication(post.id, post.myApplicationId);
      updatePostEverywhere(post.id, (item) => ({ ...item, myApplicationStatus: "withdrawn" }));
      notify.success("Đã rút đơn ứng tuyển.");
    } catch (error) {
      notify.error(getErrorMessage(error, "Không thể rút đơn ứng tuyển."));
    } finally {
      setWithdrawingId(null);
      await queryClient.invalidateQueries({ queryKey: postKeys.all() });
    }
  };

  const invite = async (postId) => {
    try {
      await profilePostApi.invite(postId);
      updatePostEverywhere(postId, (item) => ({ ...item, hasApplied: true, myApplicationStatus: "pending" }));
      notify.success("Người dùng đã được mời tham gia nhóm thành công!");
    } catch (error) {
      notify.error(getErrorMessage(error, "Không thể mời người dùng."));
    }
  };

  const removePost = async (remove, postId) => {
    const ok = await confirm({
      title: "Xóa bài viết",
      content: "Bạn có chắc chắn muốn xóa bài viết này không?",
      okText: "Xóa",
      cancelText: "Hủy",
      danger: true,
    });
    if (!ok) return;
    try {
      await remove(postId);
      notify.success("Xóa bài viết thành công.");
      reload();
    } catch (error) {
      notify.error("Xóa bài viết thất bại.", getErrorMessage(error) || "Vui lòng thử lại.");
    }
  };

  const openEdit = (kind, post) => {
    setEditingPost(post);
    setModal(kind);
  };

  return {
    ...posts,
    myMajorId: majorId || "",
    membership,
    myGroupDetails,
    userRole,
    candidateMatchFor: (userId) => candidateMatches.get(String(userId ?? "").toLowerCase()) ?? null,
    canCreateRecruitmentPost,
    canCreateProfilePost,
    /** Modal đang mở: "createRecruitment" | "createProfile" | "editRecruitment" | "editProfile" | null. */
    modal,
    editingPost,
    openCreateRecruitment: () => setModal("createRecruitment"),
    openCreateProfile: () => setModal("createProfile"),
    openEditRecruitment: (post) => openEdit("editRecruitment", post),
    openEditProfile: (post) => openEdit("editProfile", post),
    closeModal: () => setModal(null),
    /** Gọi sau khi thêm/sửa bài thành công. */
    reload,
    deleteRecruitmentPost: (postId) => removePost(recruitmentPostApi.remove, postId),
    deleteProfilePost: (postId) => removePost(profilePostApi.remove, postId),
    detailOpen,
    detailPostId,
    openDetail: (postId) => {
      if (!postId) return;
      setDetailPostId(postId);
      setDetailOpen(true);
    },
    closeDetail: () => setDetailOpen(false),
    applyPost,
    applyLoadingId,
    openApply: (post) => post?.id && setApplyPost(post),
    closeApply: () => setApplyPost(null),
    submitApply,
    withdrawingId,
    withdrawApplication,
    invite,
    goProfile: (userObj = {}) => {
      const id = typeof userObj === "string" ? userObj : resolveUserId(userObj);
      if (id) navigate(`/profile/${id}`);
    },
  };
};
