import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/store/authStore";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { recruitmentPostApi } from "@/features/posts/api/recruitmentPostApi";
import { profilePostApi } from "@/features/posts/api/profilePostApi";
import { postKeys, postQueries } from "@/features/posts/api/postQueries";
import { matchingQueries } from "@/features/matching/api/matchingQueries";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { useRealtimeEvent } from "@/shared/realtime/useRealtime";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";

/** Tab: "groups" (bài tuyển thành viên của nhóm) | "individuals" (bài giới thiệu bản thân). */
export const FORUM_TABS = ["groups", "individuals"];
const TYPE_BY_TAB = { groups: "group_hiring", individuals: "individual" };

// Số kỹ năng hiện ở mục "Kỹ năng được nhắc nhiều".
const TRENDING_LIMIT = 5;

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

/** Chuyên ngành của bài: bài tuyển lấy theo nhóm, bài cá nhân lấy theo người đăng. */
export const getPostMajorId = (item) =>
  item?.majorId || item?.major?.majorId || item?.group?.majorId || item?.group?.major?.majorId || item?.user?.majorId || "";

/** Tách danh sách kỹ năng của bài (mảng, CSV hoặc chuỗi JSON) thành mảng chữ thường. */
const postSkills = (item) => {
  // API trả kỹ năng bài tuyển ở trường "skills" (mảng token); các tên cũ giữ lại cho dữ liệu đã lưu đệm.
  const raw = item?.type === "group_hiring" ? item?.skills ?? item?.required_skills ?? item?.requiredSkills : item?.skills;
  if (Array.isArray(raw)) return raw.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
  const str = String(raw || "").trim();
  if (str.startsWith("[")) {
    try {
      return JSON.parse(str).map((s) => String(s).trim().toLowerCase()).filter(Boolean);
    } catch {
      // Không phải JSON thì xử lý như CSV.
    }
  }
  return str.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
};

const isOpenPost = (item) => {
  const status = String(item?.status || "").toLowerCase();
  return status !== "closed" && status !== "expired";
};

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

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("groups");
  const [modal, setModal] = useState(null); // "createRecruitment" | "createProfile" | "editRecruitment" | "editProfile"
  const [editingPost, setEditingPost] = useState(null);
  const [query, setQuery] = useState("");
  const [majorFilter, setMajorFilter] = useState("");
  const { majors } = useMajors({ enabled: true });
  const [debouncedQuery, setDebouncedQuery] = useState("");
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

  // Không có từ khóa: tải toàn bộ rồi lọc phía client. Có từ khóa: tìm theo kỹ năng trên server.
  const searchText = debouncedQuery.trim();
  const allPostsQuery = useQuery(postQueries.list());
  useQueryError(allPostsQuery.error, () => notify.error("Lỗi", "Không tải được danh sách bài đăng", { duration: 3000 }));
  const allPostsData = useMemo(() => allPostsQuery.data ?? [], [allPostsQuery.data]);
  const searchParams = useMemo(() => ({ skills: normalizeSkills(searchText), majorId: majorFilter || undefined }), [searchText, majorFilter]);
  const searchQuery = useQuery({ ...postQueries.search(activeTab, searchParams), enabled: Boolean(searchText) });
  const useServerSearch = Boolean(searchText) && searchQuery.isSuccess;
  const postsData = useMemo(
    () => (searchText ? (searchQuery.data ?? []) : allPostsData.filter((x) => x?.type === TYPE_BY_TAB[activeTab])),
    [searchText, searchQuery.data, allPostsData, activeTab],
  );
  const isLoadingPosts = searchText ? searchQuery.isFetching : allPostsQuery.isLoading;

  const userRole = membership.status === "leader" ? "leader" : "individual";
  // Trưởng nhóm có bài tuyển đang mở thì mỗi bài "Tìm nhóm" hiện độ phù hợp với bài tuyển đó.
  const candidatesQuery = useQuery({ ...matchingQueries.candidates(membership.groupId), enabled: userRole === "leader" && Boolean(membership.groupId), retry: false });
  const candidateMatches = useMemo(() => new Map((candidatesQuery.data?.items ?? []).map((item) => [String(item.userId).toLowerCase(), item.match])), [candidatesQuery.data]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(timer);
  }, [query]);

  // Sửa một bài trong mọi bộ đệm danh sách / kết quả tìm kiếm.
  const updatePostEverywhere = useCallback(
    (postId, update) =>
      queryClient.setQueriesData({ queryKey: postKeys.all() }, (posts) =>
        Array.isArray(posts) ? posts.map((post) => (post?.id === postId ? update(post) : post)) : posts,
      ),
    [queryClient],
  );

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

  // Tự tải lại danh sách khi có bài thay đổi, kể cả thao tác từ tab khác của cùng tài khoản.
  // Kết quả tìm kiếm nằm ở bộ đệm riêng nên không bị đè.
  useEffect(() => {
    let timer = null;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => queryClient.invalidateQueries({ queryKey: postKeys.all() }), 600);
    };
    realtimeClient.joinForum();
    const offChanged = realtimeClient.on("ForumChanged", refresh);
    const offReconnected = realtimeClient.on("Reconnected", refresh);
    return () => {
      clearTimeout(timer);
      offChanged();
      offReconnected();
      realtimeClient.leaveForum();
    };
  }, [queryClient]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, activeTab, majorFilter]);

  // Sau khi thêm/sửa/xóa bài: làm mới danh sách và nhóm của mình (đăng bài tuyển đổi trạng thái nhóm).
  const reload = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: postKeys.all() });
    if (membership.groupId) queryClient.invalidateQueries({ queryKey: groupKeys.detail(membership.groupId) });
  }, [queryClient, membership.groupId]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return postsData.filter((item) => {
      if (!isOpenPost(item)) return false;
      if (majorFilter && getPostMajorId(item) !== majorFilter) return false;
      return useServerSearch || !q || buildSearchText(item).includes(q);
    });
  }, [postsData, debouncedQuery, useServerSearch, majorFilter]);

  // Bài đang mở của tab hiện tại (chưa lọc chuyên ngành, chưa tìm kiếm): dùng cho bộ đếm và kỹ năng nổi bật.
  const tabPosts = useMemo(
    () => allPostsData.filter((x) => x?.type === TYPE_BY_TAB[activeTab] && isOpenPost(x)),
    [allPostsData, activeTab],
  );

  /** Số bài theo chuyên ngành: { [majorId]: số bài }, all = tổng. */
  const majorCounts = useMemo(
    () =>
      tabPosts.reduce(
        (acc, item) => {
          const id = getPostMajorId(item);
          if (id) acc[id] = (acc[id] || 0) + 1;
          acc.all += 1;
          return acc;
        },
        { all: 0 },
      ),
    [tabPosts],
  );

  /** Top kỹ năng được nhắc nhiều nhất (theo chuyên ngành đang lọc): [{ skill, count }]. */
  const trendingSkills = useMemo(() => {
    const counts = new Map();
    tabPosts
      .filter((item) => !majorFilter || getPostMajorId(item) === majorFilter)
      .forEach((item) => postSkills(item).forEach((skill) => counts.set(skill, (counts.get(skill) || 0) + 1)));
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TRENDING_LIMIT)
      .map(([skill, count]) => ({ skill, count }));
  }, [tabPosts, majorFilter]);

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
    isLoadingPosts,
    activeTab,
    setActiveTab,
    query,
    setQuery,
    /** Danh sách chuyên ngành để lọc: [{ majorId, majorName }]. */
    majors,
    majorFilter,
    setMajorFilter,
    majorCounts,
    trendingSkills,
    /** Chuyên ngành của người dùng hiện tại (gợi ý lọc nhanh). */
    myMajorId: majorId || "",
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
