import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useAuthStore } from "@/features/auth/store/authStore";
import { topicApi } from "@/features/topics/api/topicApi";
import { groupApi } from "@/features/groups/api/groupApi";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import logger from "@/shared/utils/logger";
import { getTopicSelectionState } from "@/features/topics/utils/topicUtils";

const CLOSED_INVITE = { open: false, topic: null, loading: false, message: "" };
const CLOSED_DETAIL = { open: false, topic: null, loading: false };

/** Chuẩn hóa đề tài từ API cho trang khám phá; bỏ đề tài đã đóng. */
const mapTopics = (list) =>
  (list || [])
    .filter((t) => (t.status || "open").toLowerCase() !== "closed")
    .map((t) => ({
      ...t,
      topicId: t.topicId || t.id,
      title: t.title || t.topicName || "Untitled",
      description: t.description || "",
      domain: t.majorName || "General",
      majorId: t.majorId,
      status: t.status || "open",
      tags: [t.status || "open"],
      mentor: (t.mentors?.[0] && (t.mentors[0].mentorName || t.mentors[0].name)) || t.createdByName || "",
      mentorsRaw: t.mentors || [],
      members: (t.mentors || []).map((m) =>
        (m.mentorName || m.name || "M")
          .split(" ")
          .map((n) => n[0])
          .join(""),
      ),
      createdAt: t.createdAt,
      attachedFiles: t.attachedFiles || [],
      referenceDocs: t.referenceDocs || [],
      registrationFile: t.registrationFile || null,
      topicSkills: t.skills || [],
      groups: t.groups || [],
    }));

/**
 * Trang khám phá đề tài (sinh viên): danh sách đề tài mở của học kỳ, lọc theo chuyên ngành, xem chi tiết,
 * chọn đề tài cho nhóm và gửi lời mời tới mentor của đề tài.
 * getSelectionState(topic) cho biết nhóm có chọn được đề tài đó không (xem getTopicSelectionState).
 */
export const useDiscoverTopics = () => {
  const { t } = useTranslation();
  const userInfo = useAuthStore((state) => state.userInfo);
  const [projects, setProjects] = useState([]);
  const [membership, setMembership] = useState({ hasGroup: false, groupId: null, status: null });
  const [myGroupDetails, setMyGroupDetails] = useState(null);
  const [invite, setInvite] = useState(CLOSED_INVITE);
  const [detail, setDetail] = useState(CLOSED_DETAIL);
  const [majorFilter, setMajorFilter] = useState("all");
  const [isLoadingTopics, setIsLoadingTopics] = useState(true);
  const { majors } = useMajors({
    onError: () =>
      notify.error(t("failedLoadMajors") || "Failed to load majors", t("couldNotLoadMajors") || "Could not load major categories"),
  });

  const refetchTopics = useCallback(async () => {
    const semesterId = userInfo?.semester?.semesterId;
    const res = await topicApi.list(semesterId ? { semesterId } : {});
    setProjects(mapTopics(toList(res.data)));
  }, [userInfo]);

  const refetchGroupData = useCallback(async () => {
    try {
      const res = await groupApi.getMembership();
      const groupId = res?.data?.groupId || null;
      setMembership({ hasGroup: !!res?.data?.hasGroup, groupId, status: res?.data?.status || null });
      if (groupId) {
        try {
          setMyGroupDetails((await groupApi.getById(groupId))?.data || null);
        } catch {
          setMyGroupDetails(null);
        }
      }
    } catch (error) {
      logger.error("Failed to refetch group data:", error);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setIsLoadingTopics(true);
      try {
        await refetchTopics();
      } catch {
        notify.error(t("failedLoadTopics") || "Failed to load topics");
      } finally {
        if (mounted) setIsLoadingTopics(false);
      }
    })();
    // Trước đây chỉ tải sau khi gửi lời mời, nên trạng thái chờ duyệt của nhóm hiển thị sai lúc mở trang.
    refetchGroupData();
    return () => {
      mounted = false;
    };
    // Tải lại khi học kỳ của người dùng đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refetchTopics, refetchGroupData]);

  const filteredProjects = useMemo(
    () => (majorFilter === "all" ? projects : projects.filter((p) => String(p.majorId) === String(majorFilter))),
    [projects, majorFilter],
  );

  const getSelectionState = (topic) => getTopicSelectionState(topic, { membership, myGroupDetails, allProjects: projects });

  const openDetail = async (topic) => {
    if (!topic?.topicId) return;
    setDetail({ open: true, topic, loading: true });
    try {
      const fullTopic = (await topicApi.getById(topic.topicId)).data;
      setDetail({
        open: true,
        loading: false,
        topic: fullTopic
          ? {
              ...topic,
              ...fullTopic,
              registrationFile: fullTopic.registrationFile || topic.registrationFile,
              topicSkills: fullTopic.skills || topic.topicSkills,
              score: topic.score,
              matchingSkills: topic.matchingSkills,
            }
          : topic,
      });
    } catch {
      setDetail({ open: true, topic, loading: false });
    }
  };

  /** Mở hộp thoại gửi lời mời mentor; chỉ đề tài đang mở mới chọn được. */
  const openInvite = (topic) => {
    if (!topic) return;
    if (String(topic.status || topic.tags?.[0] || "").toLowerCase() !== "open") {
      notify.info(
        t("topicNotOpen") || "Topic không ở trạng thái Open",
        t("onlyOpenTopicSelectable") || "Chỉ có thể chọn topic trạng thái Open.",
      );
      return;
    }
    setDetail(CLOSED_DETAIL);
    setInvite({ open: true, topic, loading: false, message: "" });
  };

  /** Gán đề tài cho nhóm của tôi và mời mentor đầu tiên của đề tài. */
  const submitInvite = async () => {
    const { topic, message } = invite;
    if (!topic) return;
    setInvite((s) => ({ ...s, loading: true }));
    try {
      const myGroups = (await groupApi.listMine())?.data || [];
      if (!myGroups.length) {
        notify.error(t("noGroupFound"), t("pleaseCreateOrJoinGroup"));
        return;
      }
      const groupId = myGroups[0].id || myGroups[0].groupId;
      await groupApi.assignTopic(groupId, topic.topicId);
      const mentor = (topic.mentorsRaw || [])[0];
      if (!mentor) {
        notify.info(t("noMentorFound") || "Không tìm thấy mentor", t("topicHasNoMentor") || "Topic này không có mentor gắn kèm");
        return;
      }
      await groupApi.inviteMentor(groupId, { mentorUserId: mentor.mentorId, topicId: topic.topicId || topic.id, message });
      await refetchGroupData();
      await refetchTopics();
      notify.success(
        t("topicSelected") || "Đã chọn topic",
        `${t("successfullySelected") || "Đã chọn"} "${topic.title}" ${t("andSentMentorInvite") || "và đã gửi thư mời cho mentor"}`,
      );
    } catch (error) {
      const errorMessage = getErrorMessage(error) || "";
      let title = t("failedToSelectTopic") || "Thất bại";
      let description = errorMessage || t("pleaseTryAgain");
      if (error?.status === 403) {
        title = t("notAuthorized") || "Không có quyền";
        description = t("onlyLeaderCanSelectTopic") || "Chỉ trưởng nhóm mới có thể chọn topic cho nhóm.";
      } else if (error?.status === 409) {
        if (errorMessage.includes("Group already has a pending mentor invitation for another topic")) {
          title = t("invitePendingOtherTopic") || "Lời mời đang chờ cho topic khác";
          description =
            t("invitePendingOtherTopicDesc") ||
            "Nhóm của bạn đang có lời mời mentor cho một topic khác. Vui lòng chờ xử lý xong trước khi chọn topic mới.";
        } else {
          title = t("cannotSelectTopic") || "Không thể chọn topic";
          description = errorMessage || t("pleaseTryAgain") || "Vui lòng thử lại.";
        }
      }
      notify.info(title, description);
    } finally {
      setInvite(CLOSED_INVITE);
    }
  };

  return {
    isLoadingTopics,
    topics: filteredProjects,
    majors,
    majorFilter,
    setMajorFilter,
    membership,
    myGroupDetails,
    hasGroupTopic: Boolean(myGroupDetails?.topicId || myGroupDetails?.topic?.topicId),
    getSelectionState,
    detail,
    openDetail,
    closeDetail: () => setDetail(CLOSED_DETAIL),
    invite,
    openInvite,
    setInviteMessage: (message) => setInvite((s) => ({ ...s, message })),
    closeInvite: () => setInvite(CLOSED_INVITE),
    submitInvite,
  };
};
