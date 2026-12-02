import React, {
  useEffect,
  useState,
  useCallback,
} from "react";
import TopicFilterSidebar from "@/features/topics/components/TopicFilterSidebar";
import TopicCard from "@/features/topics/components/TopicCard";
import TopicDetailModal from "@/features/topics/components/TopicDetailModal";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { Modal, Input, notification } from "antd";
import { Sparkles } from "lucide-react";
import { topicApi } from "@/features/topics/api/topicApi";
import { groupApi } from "@/features/groups/api/groupApi";
import { toList } from "@/shared/utils/collection";
import { useAuthStore } from "@/features/auth/store/authStore";
import { getErrorMessage } from "@/shared/api/apiError";

const DiscoverTopicsPage = () => {
  const { t } = useTranslation();
  const userInfo = useAuthStore((state) => state.userInfo);
  const [projects, setProjects] = useState([]);
  const [membership, setMembership] = useState({
    hasGroup: false,
    groupId: null,
    status: null,
  });
  const [myGroupDetails, setMyGroupDetails] = useState(null);
  const [inviteState, setInviteState] = useState({
    open: false,
    topic: null,
    loading: false,
    message: "",
  });
  const [detailModalState, setDetailModalState] = useState({
    open: false,
    topic: null,
    loading: false,
  });
  const [filteredProjects, setFilteredProjects] = useState([]);
  const [filters, setFilters] = useState({
    major: "all",
  });
  const [isLoadingTopics, setIsLoadingTopics] = useState(true);


  const mapTopics = useCallback((list) => {
    return (list || [])
      .filter((t) => {
        const status = (t.status || "open").toLowerCase();
        return status !== "closed";
      })
      .map((t) => ({
        ...t,
        topicId: t.topicId || t.id,
        title: t.title || t.topicName || "Untitled",
        description: t.description || "",
        domain: t.majorName || "General",
        majorId: t.majorId,
        status: t.status || "open",
        tags: [t.status || "open"],
        mentor:
          (t.mentors &&
            t.mentors[0] &&
            (t.mentors[0].mentorName || t.mentors[0].name)) ||
          t.createdByName ||
          "",
        mentorsRaw: t.mentors || [],
        progress: 0,
        members: (t.mentors || []).map((m) =>
          (m.mentorName || m.name || "M")
            .split(" ")
            .map((n) => n[0])
            .join("")
        ),
        createdAt: t.createdAt,
        attachedFiles: t.attachedFiles || [],
        referenceDocs: t.referenceDocs || [],
        registrationFile: t.registrationFile || null,
        topicSkills: t.skills || [],
        groups: t.groups || [],
      }));
  }, []);

  const refetchTopics = useCallback(async () => {
    try {
      const semesterId = userInfo?.semester?.semesterId;
      const params = semesterId ? { semesterId } : {};
      const res = await topicApi.list(params);
      const list = toList(res.data);
      const mapped = mapTopics(list);
      setProjects(mapped);
      setFilteredProjects(mapped);
    } catch (err) {
      console.error("Failed to refetch topics:", err);
    }
  }, [mapTopics, userInfo]);

  const refetchGroupData = useCallback(async () => {
    try {
      const res = await groupApi.getMembership();
      const groupId = res?.data?.groupId || null;
      const hasGroup = !!res?.data?.hasGroup;
      const status = res?.data?.status || null;
      setMembership({
        hasGroup,
        groupId,
        status,
      });

      if (groupId) {
        try {
          const groupRes = await groupApi.getById(groupId);
          setMyGroupDetails(groupRes?.data || null);
        } catch {
          setMyGroupDetails(null);
        }
      }
    } catch (err) {
      console.error("Failed to refetch group data:", err);
    }
  }, []);


  useEffect(() => {
    let mounted = true;
    const fetchTopics = async () => {
      try {
        setIsLoadingTopics(true);
        await refetchTopics();
      } catch {
        notification.error({
          message: t("failedLoadTopics") || "Failed to load topics",
        });
      } finally {
        if (mounted) setIsLoadingTopics(false);
      }
    };
    fetchTopics();
    return () => {
      mounted = false;
    };
  }, [refetchTopics, t]);

  useEffect(() => {
    let filtered = [...projects];



    if (filters.major !== "all") {
      filtered = filtered.filter(
        (p) => String(p.majorId) === String(filters.major)
      );
    }

    setFilteredProjects(filtered);
  }, [filters, projects]);

  const handleFilterChange = useCallback((newFilters) => {
    setFilters(newFilters);
  }, []);

  const handleViewTopicDetail = useCallback(async (topic) => {
    if (!topic?.topicId) return;

    setDetailModalState({ open: true, topic, loading: true });

    try {
      const res = await topicApi.getById(topic.topicId);
      const fullTopic = res.data;

      if (fullTopic) {
        const mergedTopic = {
          ...topic,
          ...fullTopic,
          registrationFile:
            fullTopic.registrationFile || topic.registrationFile,
          topicSkills: fullTopic.skills || topic.topicSkills,
          score: topic.score,
          matchingSkills: topic.matchingSkills,
        };

        setDetailModalState({ open: true, topic: mergedTopic, loading: false });
      } else {
        setDetailModalState({ open: true, topic, loading: false });
      }
    } catch {
      setDetailModalState({ open: true, topic, loading: false });
    }
  }, []);
  const openInviteModal = useCallback(
    (p) => {
      if (!p) return;
      const st = String(p.status || p.tags?.[0] || "").toLowerCase();

      if (st !== "open") {
        notification.info({
          message: t("topicNotOpen") || "Topic không ở trạng thái Open",
          description:
            t("onlyOpenTopicSelectable") ||
            "Chỉ có thể chọn topic trạng thái Open.",
        });
        return;
      }

      setInviteState({ open: true, topic: p, loading: false, message: "" });
    },
    [t]
  );

  return (
    <div className="min-h-screen bg-[#f7fafc] pt-20 md:pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 mb-6 md:mb-8">
        <h1 className="text-3xl md:text-4xl font-extrabold text-[#1a1a1a] mb-2">
          {t("findProjects")}
        </h1>
        <p className="text-gray-500 text-base md:text-lg">
          {t("discoverProjects")}
        </p>
      </div>

      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[280px_1fr] xl:grid-cols-[340px_1fr] gap-6 md:gap-8 px-4 sm:px-6 md:px-8">
        <div className="hidden lg:block flex-shrink-0">
          <TopicFilterSidebar onFilterChange={handleFilterChange} />
        </div>

        <div className="flex flex-col gap-4 md:gap-6">
          {isLoadingTopics ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-gray-200 border-t-[#FF7A00] rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-[#FF7A00] animate-pulse" />
                </div>
              </div>
              <p className="mt-6 text-gray-600 font-medium text-lg">
                {t("loadingTopics") || "Loading topics..."}
              </p>
              <p className="mt-2 text-gray-500 text-sm">
                {t("pleaseWait") || "Please wait a moment"}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {filteredProjects.length > 0 ? (
                <>

                  {filteredProjects.map((project) => (
                    <TopicCard
                      key={project.topicId}
                      project={project}
                      onSelectTopic={openInviteModal}
                      onViewDetail={handleViewTopicDetail}
                      hasGroupTopic={
                        !!(
                          myGroupDetails?.topicId ||
                          myGroupDetails?.topic?.topicId
                        )
                      }
                      membership={membership}
                      myGroupDetails={myGroupDetails}
                      allProjects={projects}
                    />
                  ))}
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 px-4">
                  <div className="text-gray-400 mb-4">
                    <svg
                      className="w-24 h-24 mx-auto"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                      />
                    </svg>
                  </div>
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">
                    {t("noProjectsFound") || "No Projects Found"}
                  </h3>
                  <p className="text-gray-500 text-center max-w-md">
                    {t("noProjectsDescription") ||
                      "No projects match your current filters. Try adjusting your filter criteria."}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <TopicDetailModal
        isOpen={detailModalState.open}
        onClose={() =>
          setDetailModalState({ open: false, topic: null, loading: false })
        }
        topic={detailModalState.topic}
        onSelectTopic={(topic) => {
          setDetailModalState({ open: false, topic: null, loading: false });
          openInviteModal(topic);
        }}
        loading={inviteState.loading}
        detailLoading={detailModalState.loading}
        hasGroupTopic={
          !!(myGroupDetails?.topicId || myGroupDetails?.topic?.topicId)
        }
        membership={membership}
        myGroupDetails={myGroupDetails}
        allProjects={projects}
      />
      <Modal
        open={inviteState.open}
        title={t("inviteMentor") || "Mời mentor"}
        onCancel={() =>
          setInviteState({
            open: false,
            topic: null,
            loading: false,
            message: "",
          })
        }
        onOk={async () => {
          const { topic } = inviteState;
          if (!topic) return;

          try {
            setInviteState((s) => ({ ...s, loading: true }));
            const myGroupsRes = await groupApi.listMine();
            const myGroups = myGroupsRes?.data || [];
            if (!myGroups.length) {
              notification.error({
                message: t("noGroupFound"),
                description: t("pleaseCreateOrJoinGroup"),
              });
              return;
            }
            const group = myGroups[0];
            const groupId = group.id || group.groupId;
            await groupApi.assignTopic(groupId, topic.topicId);
            const mentorCandidate = (topic.mentorsRaw || [])[0];
            if (!mentorCandidate) {
              notification.info({
                message: t("noMentorFound") || "Không tìm thấy mentor",
                description:
                  t("topicHasNoMentor") || "Topic này không có mentor gắn kèm",
              });
              setInviteState({
                open: false,
                topic: null,
                loading: false,
                message: "",
              });
              return;
            }

            const mentorUserId = mentorCandidate.mentorId;
            await groupApi.inviteMentor(groupId, {
              mentorUserId,
              topicId: topic.topicId || topic.id,
              message: inviteState.message,
            });

            await refetchGroupData();
            await refetchTopics();

            notification.success({
              message: t("topicSelected") || "Đã chọn topic",
              description:
                (t("successfullySelected") || "Đã chọn") +
                ` "${topic.title}" ` +
                (t("andSentMentorInvite") || "và đã gửi thư mời cho mentor"),
            });

            setInviteState({
              open: false,
              topic: null,
              loading: false,
              message: "",
            });
          } catch (err) {
            const statusCode = err?.status;
            const errorMessage =
              getErrorMessage(err) ||
              "";

            let errorTitle = t("failedToSelectTopic") || "Thất bại";
            let errorDesc = errorMessage || t("pleaseTryAgain");

            if (statusCode === 403) {
              errorTitle = t("notAuthorized") || "Không có quyền";
              errorDesc =
                t("onlyLeaderCanSelectTopic") ||
                "Chỉ trưởng nhóm mới có thể chọn topic cho nhóm.";
            } else if (statusCode === 409) {
              if (
                errorMessage.includes(
                  "Group already has a pending mentor invitation for another topic"
                )
              ) {
                errorTitle =
                  t("invitePendingOtherTopic") ||
                  "Lời mời đang chờ cho topic khác";
                errorDesc =
                  t("invitePendingOtherTopicDesc") ||
                  "Nhóm của bạn đang có lời mời mentor cho một topic khác. Vui lòng chờ xử lý xong trước khi chọn topic mới.";
              } else {
                errorTitle = t("cannotSelectTopic") || "Không thể chọn topic";
                errorDesc =
                  errorMessage || t("pleaseTryAgain") || "Vui lòng thử lại.";
              }
            }

            notification.info({
              message: errorTitle,
              description: errorDesc,
            });
          } finally {
            setInviteState({
              open: false,
              topic: null,
              loading: false,
              message: "",
            });
          }
        }}
        okButtonProps={{
          className: "!bg-[#FF7A00] hover:!opacity-90 !text-white !border-none",
        }}
        cancelButtonProps={{
          className:
            "!border-gray-300 hover:!border-orange-400 hover:!text-orange-400 transition-all",
        }}
        confirmLoading={inviteState.loading}
      >
        <p className="text-sm mb-2">
          {t("sendingInviteForTopic") || "Gửi lời mời mentor cho topic"}:{" "}
          <strong>{inviteState.topic?.title}</strong>
        </p>
        <Input.TextArea
          rows={4}
          placeholder={t("enterMessage") || "Nhập lời nhắn đến mentor"}
          value={inviteState.message}
          onChange={(e) =>
            setInviteState((s) => ({ ...s, message: e.target.value }))
          }
        />
      </Modal>
    </div>
  );
};

export default DiscoverTopicsPage;
