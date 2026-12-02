import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useAuthStore } from "@/features/auth/store/authStore";
import { groupApi } from "@/features/groups/api/groupApi";
import { recruitmentPostApi } from "@/features/posts/api/recruitmentPostApi";
import { profilePostApi } from "@/features/posts/api/profilePostApi";
import { useRealtimeEvent } from "@/shared/realtime/useRealtime";
import { toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";

/** Tab: "groups" (bài tuyển thành viên của nhóm) | "individuals" (bài giới thiệu bản thân). */
export const FORUM_TABS = ["groups", "individuals"];
const TYPE_BY_TAB = { groups: "group_hiring", individuals: "individual" };

const normalizeSkills = (q) =>
  q
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(",");

/** Chuỗi để tìm kiếm phía client cho một bài đăng. */
const buildSearchText = (item) =>
  [
    item?.title,
    item?.description,
    item?.groupName,
    item?.group?.name,
    item?.userDisplayName,
    item?.group?.leader?.displayName,
    item?.leader?.displayName,
    item?.owner?.displayName,
    item?.major?.majorName,
    item?.majorName,
    item?.topic?.name,
    item?.topicName,
    item?.skills ? String(item.skills) : "",
    item?.positionNeeded ?? item?.position_needed ?? "",
  ]
    .filter(Boolean)
    .map((s) => String(s).toLowerCase())
    .join(" ");

const resolveUserId = (userObj = {}) =>
  userObj.userId || userObj.id || userObj.user?.userId || userObj.user?.id || userObj.accountId || userObj.ownerId || "";

/**
 * Diễn đàn (sinh viên): bài tuyển của nhóm và bài giới thiệu cá nhân, tìm kiếm (có từ khóa thì tìm theo kỹ năng
 * trên server), phân trang, ứng tuyển vào nhóm, mời cá nhân vào nhóm, thêm/sửa/xóa bài của mình.
 * Trạng thái ứng tuyển cập nhật realtime qua InvitationCreated / InvitationStatusChanged.
 */
export const useForum = () => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const majorId = userInfo?.majorId;

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [membership, setMembership] = useState({ hasGroup: false, groupId: null, status: null });
  const [myGroupDetails, setMyGroupDetails] = useState(null);
  const [activeTab, setActiveTab] = useState("groups");
  const [modal, setModal] = useState(null); // "createRecruitment" | "createProfile" | "editRecruitment" | "editProfile"
  const [editingPost, setEditingPost] = useState(null);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [postsData, setPostsData] = useState([]);
  const [allPostsData, setAllPostsData] = useState([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailPostId, setDetailPostId] = useState(null);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [applyLoadingId, setApplyLoadingId] = useState(null);
  const [applyPost, setApplyPost] = useState(null);
  const [useServerSearch, setUseServerSearch] = useState(false);
  const membershipFetchedRef = useRef(false);

  const userRole = membership.status === "leader" ? "leader" : "individual";

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const updatePostEverywhere = useCallback((postId, update) => {
    const apply = (posts) => (posts || []).map((post) => (post?.id === postId ? update(post) : post));
    setAllPostsData(apply);
    setPostsData(apply);
  }, []);

  useRealtimeEvent(
    "InvitationCreated",
    useCallback(
      (payload) => {
        if (payload.type === "profile_post" && payload.postId) {
          updatePostEverywhere(payload.postId, (post) => ({ ...post, hasApplied: true, myApplicationStatus: "pending" }));
        }
      },
      [updatePostEverywhere],
    ),
  );
  useRealtimeEvent(
    "InvitationStatusChanged",
    useCallback(
      (payload) => {
        if (payload.postId) updatePostEverywhere(payload.postId, (post) => ({ ...post, myApplicationStatus: payload.status }));
      },
      [updatePostEverywhere],
    ),
  );

  useEffect(() => {
    if (membershipFetchedRef.current) return;
    membershipFetchedRef.current = true;
    (async () => {
      try {
        const res = await groupApi.getMembership();
        const m = { hasGroup: !!res?.data?.hasGroup, groupId: res?.data?.groupId || null, status: res?.data?.status || null };
        setMembership(m);
        if (m.groupId) {
          try {
            setMyGroupDetails((await groupApi.getById(m.groupId))?.data || null);
          } catch {
            setMyGroupDetails(null);
          }
        }
      } catch {
        // Không lấy được thông tin nhóm thì coi như chưa có nhóm.
      }
    })();
  }, []);

  const loadAllPosts = useCallback(
    async ({ showError = false, shouldUpdate = () => true, setLoading = true } = {}) => {
      try {
        if (setLoading && shouldUpdate()) setIsLoadingPosts(true);
        const [groupRes, individualRes] = await Promise.all([recruitmentPostApi.list(), profilePostApi.list()]);
        if (!shouldUpdate()) return;
        setAllPostsData([
          ...toList(groupRes?.data).filter((x) => x?.type === "group_hiring"),
          ...toList(individualRes?.data).filter((x) => x?.type === "individual"),
        ]);
      } catch {
        if (showError && shouldUpdate()) {
          notify.error(t("error") || "Error", t("failedToFetchPosts") || "Failed to fetch posts", { duration: 3000 });
        }
      } finally {
        if (setLoading && shouldUpdate()) setIsLoadingPosts(false);
      }
    },
    [t],
  );

  // Không có từ khóa: tải toàn bộ và lọc phía client.
  useEffect(() => {
    if (debouncedQuery.trim()) return undefined;
    setUseServerSearch(false);
    let mounted = true;
    loadAllPosts({ shouldUpdate: () => mounted });
    return () => {
      mounted = false;
    };
  }, [debouncedQuery, loadAllPosts]);

  // Có từ khóa: tìm theo kỹ năng trên server.
  useEffect(() => {
    const q = debouncedQuery.trim();
    if (!q) return undefined;
    let mounted = true;
    (async () => {
      try {
        if (mounted) setIsLoadingPosts(true);
        const params = { skills: normalizeSkills(q), majorId: majorId ?? undefined };
        const res = activeTab === "groups" ? await recruitmentPostApi.list(params) : await profilePostApi.list(params);
        if (!mounted) return;
        setPostsData(toList(res?.data).filter((x) => x?.type === TYPE_BY_TAB[activeTab]));
        setUseServerSearch(true);
        setPage(1);
      } catch {
        if (mounted) {
          setUseServerSearch(false);
          setPostsData([]);
        }
      } finally {
        if (mounted) setIsLoadingPosts(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [debouncedQuery, activeTab, majorId]);

  // Đổi tab khi không tìm trên server: lọc lại từ danh sách đã tải.
  useEffect(() => {
    if (useServerSearch) return;
    setPostsData(allPostsData.filter((x) => x?.type === TYPE_BY_TAB[activeTab]));
  }, [activeTab, allPostsData, useServerSearch]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, activeTab]);

  const reload = useCallback(() => loadAllPosts({ showError: true, setLoading: false }), [loadAllPosts]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return postsData.filter((item) => {
      const status = String(item?.status || "").toLowerCase();
      if (status === "closed" || status === "expired") return false;
      return useServerSearch || !q || buildSearchText(item).includes(q);
    });
  }, [postsData, debouncedQuery, useServerSearch]);

  const openCounts = useMemo(
    () =>
      allPostsData.reduce(
        (acc, item) => {
          if (String(item?.status || "").toLowerCase() !== "open") return acc;
          if (item?.type === "group_hiring") acc.groups += 1;
          if (item?.type === "individual") acc.individuals += 1;
          return acc;
        },
        { groups: 0, individuals: 0 },
      ),
    [allPostsData],
  );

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
      const res = await groupApi.applyViaPost(id, payload);
      const newStatus = String(res?.data?.status || "").toLowerCase() || "pending";
      updatePostEverywhere(id, (item) => ({
        ...item,
        hasApplied: true,
        myApplicationStatus: newStatus,
        myApplicationId: res?.data?.id || item?.myApplicationId || null,
        applicationsCount: (item.applicationsCount || 0) + 1,
      }));
      notify.success(t("inviteRequestSent") || "Invite request sent!");
      setDetailOpen(false);
    } catch {
      notify.error(t("failedToSendInviteRequest") || "Failed to send invite request.");
    } finally {
      setApplyLoadingId(null);
      setApplyPost(null);
    }
  };

  const invite = async (postId) => {
    try {
      await profilePostApi.invite(postId);
      updatePostEverywhere(postId, (item) => ({ ...item, hasApplied: true, myApplicationStatus: "pending" }));
      notify.success(t("userInvitedToGroup") || "User invited to the group successfully!");
    } catch (error) {
      notify.error(getErrorMessage(error, t("failedToInviteUser") || "Failed to invite user."));
    }
  };

  const removePost = async (remove, postId) => {
    const ok = await confirm({
      title: t("confirmDeletePostTitle") || "Delete this post?",
      content: t("confirmDeletePost") || "Are you sure you want to delete this post?",
      okText: t("delete") || "Delete",
      cancelText: t("cancel") || "Cancel",
      danger: true,
    });
    if (!ok) return;
    try {
      await remove(postId);
      notify.success(t("deletePostSuccess") || "Post deleted successfully");
      reload();
    } catch (error) {
      notify.error(t("deletePostFailed") || "Failed to delete post", getErrorMessage(error) || t("pleaseTryAgain") || "Please try again");
    }
  };

  const openEdit = (kind, post) => {
    setEditingPost(post);
    setModal(kind);
  };

  return {
    isLoadingPosts,
    activeTab,
    setActiveTab,
    query,
    setQuery,
    posts: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    page,
    setPage,
    pageSize,
    setPageSize,
    openCounts,
    membership,
    myGroupDetails,
    userRole,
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
    invite,
    goProfile: (userObj = {}) => {
      const id = typeof userObj === "string" ? userObj : resolveUserId(userObj);
      if (id) navigate(`/profile/${id}`);
    },
  };
};
