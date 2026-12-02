import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import {
  Plus,
  Search,
  Users,
  MessageSquare,
  CircleAlertIcon,
} from "lucide-react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import CreateRecruitmentPostModal from "@/features/posts/components/CreateRecruitmentPostModal";
import CreateProfilePostModal from "@/features/posts/components/CreateProfilePostModal";
import EditProfilePostModal from "@/features/posts/components/EditProfilePostModal";
import EditRecruitmentPostModal from "@/features/posts/components/EditRecruitmentPostModal";
import { toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import RecruitmentPostDetailModal from "@/features/posts/components/RecruitmentPostDetailModal";
import { Modal, notification } from "antd";
import ApplyModal from "@/features/posts/components/ApplyModal";
import { useNavigate } from "react-router-dom";
import RecruitmentPostCard from "@/features/posts/components/RecruitmentPostCard";
import ProfilePostCard from "@/features/posts/components/ProfilePostCard";
import Pagination from "@/shared/components/Pagination";
import { groupApi } from "@/features/groups/api/groupApi";
import { recruitmentPostApi } from "@/features/posts/api/recruitmentPostApi";
import { profilePostApi } from "@/features/posts/api/profilePostApi";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useRealtimeEvent } from "@/shared/realtime/useRealtime";
const { confirm } = Modal;
const ForumPage = () => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [membership, setMembership] = useState({
    hasGroup: false,
    groupId: null,
    status: null,
  });
  const [myGroupDetails, setMyGroupDetails] = useState(null);
  const userRole = membership.status === "leader" ? "leader" : "individual";
  const [activeTab, setActiveTab] = useState("groups");
  const [isCreatePostModalOpen, setIsCreatePostModalOpen] = useState(false);
  const [isCreatePersonalPostModalOpen, setIsCreatePersonalPostModalOpen] =
    useState(false);
  const [isEditPersonalPostModalOpen, setIsEditPersonalPostModalOpen] =
    useState(false);
  const [isEditRecruitmentPostModalOpen, setIsEditRecruitmentPostModalOpen] =
    useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const majorId = userInfo?.majorId;
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const timer = useRef(null);
  const membershipFetchedRef = useRef(false);
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setDebouncedQuery(query), 200);
    return () => timer.current && clearTimeout(timer.current);
  }, [query]);
  const [postsData, setPostsData] = useState([]);
  const [allPostsData, setAllPostsData] = useState([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailGroupId, setDetailGroupId] = useState(null);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [applyLoadingId, setApplyLoadingId] = useState(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyPost, setApplyPost] = useState(null);
  const [useServerSearch, setUseServerSearch] = useState(false);
  const normalizeSkills = (q) =>
    q
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(",");

  const handleInvitationCreated = useCallback((payload) => {
    if (payload.type === "profile_post" && payload.postId) {
      const updatePostStatus = (posts) =>
        posts.map((post) =>
          post.id === payload.postId
            ? { ...post, hasApplied: true, myApplicationStatus: "pending" }
            : post
        );

      setAllPostsData((prev) => updatePostStatus(prev));
      setPostsData((prev) => updatePostStatus(prev));
    }
  }, []);

  const handleInvitationStatusChanged = useCallback((payload) => {
    if (payload.postId) {
      const updatePostStatus = (posts) =>
        posts.map((post) =>
          post.id === payload.postId
            ? { ...post, myApplicationStatus: payload.status }
            : post
        );

      setAllPostsData((prev) => updatePostStatus(prev));
      setPostsData((prev) => updatePostStatus(prev));
    }
  }, []);

  useRealtimeEvent("InvitationCreated", handleInvitationCreated);
  useRealtimeEvent("InvitationStatusChanged", handleInvitationStatusChanged);

  useEffect(() => {
    if (membershipFetchedRef.current) return;
    membershipFetchedRef.current = true;
    (async () => {
      try {
        const res = await groupApi.getMembership();
        const m = {
          hasGroup: !!res?.data?.hasGroup,
          groupId: res?.data?.groupId || null,
          status: res?.data?.status || null,
        };
        setMembership(m);

        if (m.groupId) {
          try {
            const groupRes = await groupApi.getById(m.groupId);
            setMyGroupDetails(groupRes?.data || null);
          } catch {
            setMyGroupDetails(null);
          }
        }
      } catch {
        // Ignore membership fetch error
      }
    })();
  }, []);

  const loadAllPosts = useCallback(
    async (
      { showError = false, shouldUpdate = () => true, setLoading = true } = {}
    ) => {
      try {
        if (setLoading && shouldUpdate()) setIsLoadingPosts(true);
        const [groupRes, individualRes] = await Promise.all([
          recruitmentPostApi.list(),
          profilePostApi.list(),
        ]);

        const groupArr = toList(groupRes?.data).filter(
          (x) => x?.type === "group_hiring"
        );
        const individualArr = toList(individualRes?.data).filter(
          (x) => x?.type === "individual"
        );

        if (!shouldUpdate()) return;

        setAllPostsData([...groupArr, ...individualArr]);
      } catch {
        if (showError && shouldUpdate()) {
          notification.error({
            message: t("error") || "Error",
            description: t("failedToFetchPosts") || "Failed to fetch posts",
            placement: "topRight",
            duration: 3,
          });
        }
      } finally {
        if (setLoading && shouldUpdate()) setIsLoadingPosts(false);
      }
    },
    [t]
  );

  useEffect(() => {
    const q = debouncedQuery.trim();
    if (q) return;

    setUseServerSearch(false);
    let mounted = true;

    loadAllPosts({ shouldUpdate: () => mounted });

    return () => {
      mounted = false;
    };
  }, [debouncedQuery, loadAllPosts]);

  useEffect(() => {
    const q = debouncedQuery.trim();
    if (!q) return;

    let mounted = true;

    (async () => {
      try {
        if (mounted) setIsLoadingPosts(true);

        const params = {
          skills: normalizeSkills(q),
          majorId: majorId ?? undefined,
        };

        const res =
          activeTab === "groups"
            ? await recruitmentPostApi.list(params)
            : await profilePostApi.list(params);

        const arr = toList(res?.data).filter((x) =>
          activeTab === "groups"
            ? x?.type === "group_hiring"
            : x?.type === "individual"
        );

        if (!mounted) return;

        setPostsData(arr);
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

  /** 3) Khi activeTab thay đổi, CHỈ filter data từ allPostsData nếu KHÔNG đang search */
  useEffect(() => {
    if (useServerSearch) return;

    const groupArr = allPostsData.filter((x) => x?.type === "group_hiring");
    const individualArr = allPostsData.filter((x) => x?.type === "individual");
    setPostsData(activeTab === "groups" ? groupArr : individualArr);
  }, [activeTab, allPostsData, useServerSearch]);

  const handleCreated = useCallback(async () => {
    await loadAllPosts({ showError: true, setLoading: false });
  }, [loadAllPosts]);

  const searchIndex = useMemo(() => {
    if (useServerSearch) return new Map();

    const index = new Map();

    (postsData || []).forEach((item) => {
      const texts = [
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

      const key = item?.id ?? item;
      index.set(key, texts);
    });

    return index;
  }, [postsData, useServerSearch]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();

    return (postsData || []).filter((item) => {
      const statusStr = (item?.status || "").toString().toLowerCase();
      if (statusStr === "closed" || statusStr === "expired") return false;

      if (useServerSearch) return true;

      const searchText = searchIndex.get(item?.id ?? item) || "";
      return !q || searchText.includes(q);
    });
  }, [
    postsData,
    debouncedQuery,
    activeTab,
    useServerSearch,
    searchIndex,
  ]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, activeTab]);

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  const paged = filtered.slice(start, end);

  const openCounts = useMemo(() => {
    return (allPostsData || []).reduce(
      (acc, item) => {
        const statusStr = (item?.status || "").toString().toLowerCase();
        if (statusStr !== "open") return acc;

        if (item?.type === "group_hiring") acc.groups += 1;
        if (item?.type === "individual") acc.individuals += 1;

        return acc;
      },
      { groups: 0, individuals: 0 }
    );
  }, [allPostsData]);

  const { groups: openGroupPosts, individuals: openIndividualPosts } =
    openCounts;

  const onClickOpenApply = (post) => {
    if (!post?.id) return;
    setApplyPost(post);
    setApplyOpen(true);
  };
  const handleApplySubmit = async (payload /* { message } */) => {
    const id = applyPost?.id;
    if (!id) return;

    try {
      setApplyLoadingId(id);
      const res = await groupApi.applyViaPost(id, payload);

      const bodyStatus = (res?.data?.status || "").toString().toLowerCase();
      const newStatus = bodyStatus || "pending";

      const updatePost = (item) => {
        if (!item || item.id !== id) return item;

        const currentCount = item.applicationsCount || 0;

        return {
          ...item,
          hasApplied: true,
          myApplicationStatus: newStatus,
          myApplicationId: res?.data?.id || item?.myApplicationId || null,
          applicationsCount: currentCount + 1,
        };
      };

      setPostsData((prev) => (prev || []).map(updatePost));

      setAllPostsData((prev) => (prev || []).map(updatePost));


      notification.success({
        message: t("inviteRequestSent") || "Invite request sent!",
      });
      setDetailOpen(false);
    } catch {
      notification.error({
        message:
          t("failedToSendInviteRequest") || "Failed to send invite request.",
      });
    } finally {
      setApplyLoadingId(null);
      setApplyOpen(false);
      setApplyPost(null);
    }
  };

  const onInvite = async (postId) => {
    try {
      await profilePostApi.invite(postId);

      setAllPostsData((prev) =>
        prev.map((item) =>
          item.id === postId
            ? { ...item, hasApplied: true, myApplicationStatus: "pending" }
            : item
        )
      );
      setPostsData((prev) =>
        prev.map((item) =>
          item.id === postId
            ? { ...item, hasApplied: true, myApplicationStatus: "pending" }
            : item
        )
      );


      notification.success({
        message:
          t("userInvitedToGroup") || "User invited to the group successfully!",
      });
    } catch (error) {
      notification.error({
        message: getErrorMessage(
          error,
          t("failedToInviteUser") || "Failed to invite user."
        ),
      });
    }
  };

  const openDetail = (postId) => {
    if (!postId) {
      return;
    }
    setDetailGroupId(postId);
    setDetailOpen(true);
  };

  const resolveUserId = (userObj = {}) =>
    userObj.userId ||
    userObj.id ||
    userObj.user?.userId ||
    userObj.user?.id ||
    userObj.accountId ||
    userObj.ownerId ||
    "";

  const goProfile = (userObj = {}) => {
    const id = typeof userObj === "string" ? userObj : resolveUserId(userObj);
    if (!id) return;
    navigate(`/profile/${id}`);
  };

  const handleEditPersonalPost = (post) => {
    setEditingPost(post);
    setIsEditPersonalPostModalOpen(true);
  };

  const handleEditRecruitmentPost = (post) => {
    setEditingPost(post);
    setIsEditRecruitmentPostModalOpen(true);
  };

  const handleDeletePersonalPost = (postId) => {
    confirm({
      centered: true,
      title: t("confirmDeletePostTitle") || "Delete this post?",
      content:
        t("confirmDeletePost") || "Are you sure you want to delete this post?",
      icon: <CircleAlertIcon size="1em" />,
      okText: t("delete") || "Delete",
      okType: "danger",
      cancelText: t("cancel") || "Cancel",
      async onOk() {
        try {
          await profilePostApi.remove(postId);
          notification.success({
            message: t("deletePostSuccess") || "Post deleted successfully",
          });
          handleCreated();
        } catch (err) {
          notification.error({
            message: t("deletePostFailed") || "Failed to delete post",
            description:
              getErrorMessage(err) ||
              t("pleaseTryAgain") ||
              "Please try again",
          });
          throw err;
        }
      },
    });
  };

  const handleDeleteRecruitmentPost = (postId) => {
    confirm({
      centered: true,
      title: t("confirmDeletePostTitle") || "Delete this post?",
      content:
        t("confirmDeletePost") || "Are you sure you want to delete this post?",
      icon: <CircleAlertIcon size="1em" />,
      okText: t("delete") || "Delete",
      okType: "danger",
      cancelText: t("cancel") || "Cancel",
      async onOk() {
        try {
          await recruitmentPostApi.remove(postId);
          notification.success({
            message: t("deletePostSuccess") || "Post deleted successfully",
          });
          handleCreated();
        } catch (err) {
          notification.error({
            message: t("deletePostFailed") || "Failed to delete post",
            description:
              getErrorMessage(err) ||
              t("pleaseTryAgain") ||
              "Please try again",
          });
          throw err;
        }
      },
    });
  };

  return (
    <div className="min-h-screen bg-[#f6f8fb] pb-16 pt-10">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 pt-10 lg:px-8">
        <div className="border-b border-gray-200 pb-6 md:pb-8 mb-4 md:mb-6">
          <div className="space-y-3">
            <h1 className="mt-2 text-2xl md:text-3xl font-black tracking-tight text-gray-900">
              {t("recruitmentForum") || "Recruitment Forum"}
            </h1>
            <p className="mt-3 max-w-3xl text-sm md:text-base text-gray-400 text-muted-foreground">
              {t("recruitmentForumDescription") ||
                "Post recruitment opportunities or showcase your profile to find the perfect team match. Connect with students and groups across all departments."}
            </p>

            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-3 w-full md:w-auto">
                {userRole === "leader" &&
                  (() => {
                    if (!myGroupDetails) {
                      return (
                        <button
                          onClick={() => setIsCreatePostModalOpen(true)}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#FF7A00] px-3 md:px-4 py-2.5 text-xs md:text-sm font-bold text-white shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-4 focus:ring-blue-100 w-full md:w-auto justify-center"
                          title={t("createRecruitPost") || "Create group post"}
                        >
                          <Plus className="h-4 w-4" />
                          <span className="hidden sm:inline">
                            {t("createRecruitPost") ||
                              "Create recruitment post"}
                          </span>
                          <span className="sm:hidden">
                            {t("createRecruitPost") ||
                              "Create recruitment Post"}
                          </span>
                        </button>
                      );
                    }

                    const currentMembers =
                      myGroupDetails.currentMembers ||
                      myGroupDetails.members?.length ||
                      0;
                    const maxMembers =
                      myGroupDetails.maxMembers || myGroupDetails.capacity || 0;
                    const isGroupFull =
                      maxMembers > 0 && currentMembers >= maxMembers;

                    return !isGroupFull ? (
                      <button
                        onClick={() => setIsCreatePostModalOpen(true)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#FF7A00] px-3 md:px-4 py-2.5 text-xs md:text-sm font-bold text-white shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-4 focus:ring-blue-100 w-full md:w-auto justify-center"
                        title={t("createRecruitPost") || "Create group post"}
                      >
                        <Plus className="h-4 w-4" />
                        <span className="hidden sm:inline">
                          {t("createRecruitPost") || "Create recruitment post"}
                        </span>
                        <span className="sm:hidden">
                          {t("createRecruitPost") || "Create recruitment Post"}
                        </span>
                      </button>
                    ) : null;
                  })()}
                {userRole !== "leader" && !membership.hasGroup && (
                  <button
                    onClick={() => setIsCreatePersonalPostModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#FF7A00] px-3 md:px-4 py-2.5 text-xs md:text-sm font-bold text-white shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-4 focus:ring-blue-100 w-full md:w-auto justify-center"
                  >
                    <Plus className="h-4 w-4" />
                    <span className="hidden sm:inline">
                      {t("createPersonalPost") || "Create personal post"}
                    </span>
                    <span className="sm:hidden">
                      {t("createPersonalPost") || "Create personal Post"}
                    </span>
                  </button>
                )}
              </div>

              <div className="hidden lg:flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <MessageSquare className="w-4 h-4" />
                  <span>
                    {openGroupPosts}{" "}
                    {openGroupPosts === 1
                      ? "recruitment post"
                      : "recruitment posts"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  <span>
                    {openIndividualPosts}{" "}
                    {openIndividualPosts === 1
                      ? "student profile"
                      : "student profiles"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-4 md:mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                activeTab === "groups"
                  ? t("searchByProject") || "Search posts by project, skills…"
                  : t("searchByPeople") || "Search people by role, skills…"
              }
              className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm text-gray-700 outline-none ring-blue-100 transition focus:border-blue-500 focus:ring-4"
            />
          </div>
        </div>

        <div className="mb-4 md:mb-6">
          <div className="inline-flex w-full md:w-auto rounded-2xl border border-gray-200 bg-white p-1 shadow-sm">
            <button
              onClick={() => setActiveTab("groups")}
              className={`flex-1 md:flex-initial px-3 md:px-4 py-2 text-xs md:text-sm font-semibold rounded-xl transition ${
                activeTab === "groups"
                  ? "bg-gray-900 text-white"
                  : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              {t("postGroup") || "Post Group"}
            </button>
            <button
              onClick={() => setActiveTab("individuals")}
              className={`flex-1 md:flex-initial px-3 md:px-4 py-2 text-xs md:text-sm font-semibold rounded-xl transition ${
                activeTab === "individuals"
                  ? "bg-gray-900 text-white"
                  : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              {t("postPersonal") || "Post Personal"}
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {isLoadingPosts ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-gray-200 border-t-[#FF7A00] rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <MessageSquare className="w-6 h-6 text-[#FF7A00] animate-pulse" />
                </div>
              </div>
              <p className="mt-6 text-gray-600 font-medium text-lg">
                {t("loadingPosts") || "Loading posts..."}
              </p>
              <p className="mt-2 text-gray-500 text-sm">
                {t("pleaseWait") || "Please wait a moment"}
              </p>
            </div>
          ) : (
            <>
              {filtered.length === 0 && (
                <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-500">
                  {t("noData") || "No results found."}
                </div>
              )}

              {/* GROUP CARDS */}
              {activeTab === "groups" &&
                paged.map((p) => (
                  <RecruitmentPostCard
                    key={p.id}
                    post={p}
                    membership={membership}
                    applyLoadingId={applyLoadingId}
                    onOpenDetail={openDetail}
                    onApply={onClickOpenApply}
                    onClickLeader={goProfile}
                    onEdit={handleEditRecruitmentPost}
                    onDelete={handleDeleteRecruitmentPost}
                    currentUserId={userInfo?.userId}
                  />
                ))}

              {/* PERSONAL CARDS */}
              {activeTab === "individuals" &&
                paged.map((u) => (
                  <ProfilePostCard
                    key={u.id}
                    post={u}
                    userRole={userRole}
                    onInvite={onInvite}
                    onClickProfile={goProfile}
                    membership={membership}
                    myGroupDetails={myGroupDetails}
                    onEdit={handleEditPersonalPost}
                    onDelete={handleDeletePersonalPost}
                    currentUserId={userInfo?.userId}
                  />
                ))}

              {/* Pagination */}
              <Pagination
                page={page}
                setPage={setPage}
                pageSize={pageSize}
                setPageSize={setPageSize}
                total={total}
              />
            </>
          )}
        </div>
        <CreateRecruitmentPostModal
          isOpen={isCreatePostModalOpen}
          closeModal={() => setIsCreatePostModalOpen(false)}
          onCreated={handleCreated}
          defaultGroupId={membership.groupId || ""}
          destroyOnClose
        />
        <CreateProfilePostModal
          isOpen={isCreatePersonalPostModalOpen}
          closeModal={() => setIsCreatePersonalPostModalOpen(false)}
          onCreated={handleCreated}
          destroyOnClose
        />
        <EditProfilePostModal
          isOpen={isEditPersonalPostModalOpen}
          closeModal={() => {
            setIsEditPersonalPostModalOpen(false);
            setEditingPost(null);
          }}
          onUpdated={handleCreated}
          post={editingPost}
        />
        <EditRecruitmentPostModal
          isOpen={isEditRecruitmentPostModalOpen}
          closeModal={() => {
            setIsEditRecruitmentPostModalOpen(false);
            setEditingPost(null);
          }}
          onUpdated={handleCreated}
          post={editingPost}
          majorName={
            myGroupDetails?.major?.majorName || myGroupDetails?.majorName || ""
          }
        />
        <RecruitmentPostDetailModal
          isOpen={detailOpen}
          onClose={() => setDetailOpen(false)}
          groupId={detailGroupId}
          onApply={onClickOpenApply}
          membership={membership}
        />
        <ApplyModal
          open={applyOpen}
          onClose={() => {
            setApplyOpen(false);
            setApplyPost(null);
          }}
          post={applyPost}
          onSubmit={handleApplySubmit}
        />
      </div>
    </div>
  );
};

export default ForumPage;
