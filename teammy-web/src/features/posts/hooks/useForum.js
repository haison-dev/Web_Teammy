import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { groupApi } from "@/features/groups/api/groupApi";
import { recruitmentPostApi } from "@/features/posts/api/recruitmentPostApi";
import { profilePostApi } from "@/features/posts/api/profilePostApi";
import { useMajors } from "@/features/catalog/hooks/useMajors";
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

/** Chuyên ngành của bài: bài tuyển lấy theo nhóm, bài cá nhân lấy theo người đăng. */
export const getPostMajorId = (item) =>
  item?.majorId || item?.major?.majorId || item?.group?.majorId || item?.group?.major?.majorId || item?.user?.majorId || "";

/** Tách danh sách kỹ năng của bài (mảng, CSV hoặc chuỗi JSON) thành mảng chữ thường. */
const postSkills = (item) => {
  const raw = item?.type === "group_hiring" ? item?.required_skills ?? item?.requiredSkills : item?.skills;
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
  const [membership, setMembership] = useState({ hasGroup: false, groupId: null, status: null });
  const [myGroupDetails, setMyGroupDetails] = useState(null);
  const [activeTab, setActiveTab] = useState("groups");
  const [modal, setModal] = useState(null); // "createRecruitment" | "createProfile" | "editRecruitment" | "editProfile"
  const [editingPost, setEditingPost] = useState(null);
  const [query, setQuery] = useState("");
  const [majorFilter, setMajorFilter] = useState("");
  const { majors } = useMajors({ enabled: true });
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
          notify.error("Lỗi", "Không tải được danh sách bài đăng", { duration: 3000 });
        }
      } finally {
        if (setLoading && shouldUpdate()) setIsLoadingPosts(false);
      }
    },
    [],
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
        const params = { skills: normalizeSkills(q), majorId: majorFilter || undefined };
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
  }, [debouncedQuery, activeTab, majorFilter]);

  // Đổi tab khi không tìm trên server: lọc lại từ danh sách đã tải.
  useEffect(() => {
    if (useServerSearch) return;
    setPostsData(allPostsData.filter((x) => x?.type === TYPE_BY_TAB[activeTab]));
  }, [activeTab, allPostsData, useServerSearch]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, activeTab, majorFilter]);

  const reload = useCallback(() => loadAllPosts({ showError: true, setLoading: false }), [loadAllPosts]);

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

  /** 10 kỹ năng được nhắc nhiều nhất (theo chuyên ngành đang lọc): [{ skill, count }]. */
  const trendingSkills = useMemo(() => {
    const counts = new Map();
    tabPosts
      .filter((item) => !majorFilter || getPostMajorId(item) === majorFilter)
      .forEach((item) => postSkills(item).forEach((skill) => counts.set(skill, (counts.get(skill) || 0) + 1)));
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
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
      const res = await groupApi.applyViaPost(id, payload);
      const newStatus = String(res?.data?.status || "").toLowerCase() || "pending";
      updatePostEverywhere(id, (item) => ({
        ...item,
        hasApplied: true,
        myApplicationStatus: newStatus,
        myApplicationId: res?.data?.id || item?.myApplicationId || null,
        applicationsCount: (item.applicationsCount || 0) + 1,
      }));
      notify.success("Đã gửi yêu cầu tham gia nhóm!");
      setDetailOpen(false);
    } catch {
      notify.error("Gửi lời mời thất bại.");
    } finally {
      setApplyLoadingId(null);
      setApplyPost(null);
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
      title: "Xác Nhận Xóa Bài Viết",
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
