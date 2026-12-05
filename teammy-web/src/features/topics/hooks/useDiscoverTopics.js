import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/store/authStore";
import { topicKeys, topicQueries } from "@/features/topics/api/topicQueries";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { matchingQueries } from "@/features/matching/api/matchingQueries";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { useQueryError } from "@/shared/hooks/useQueryError";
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
      title: t.title || t.topicName || "Chưa đặt tên",
      description: t.description || "",
      domain: t.majorName || "Chung",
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
 * Trang khám phá đề tài (sinh viên): danh sách đề tài mở của học kỳ, lọc theo chuyên ngành (majorCounts: số đề tài mỗi ngành),
 * tìm theo tên/mô tả/kỹ năng/mentor (query), xem chi tiết,
 * chọn đề tài cho nhóm và gửi lời mời tới mentor của đề tài.
 * getSelectionState(topic) cho biết nhóm có chọn được đề tài đó không (xem getTopicSelectionState).
 */
export const useDiscoverTopics = () => {
  const userInfo = useAuthStore((state) => state.userInfo);
  const queryClient = useQueryClient();
  const [invite, setInvite] = useState(CLOSED_INVITE);
  const [detail, setDetail] = useState(CLOSED_DETAIL);
  const [majorFilter, setMajorFilter] = useState("all");
  const [query, setQuery] = useState("");
  const { majors } = useMajors({
    onError: () =>
      notify.error("Không thể tải chuyên ngành", "Không thể tải danh mục chuyên ngành"),
  });

  // Đề tài của học kỳ người dùng (lưu đệm theo học kỳ).
  const semesterId = userInfo?.semester?.semesterId;
  const topicsQuery = useQuery({ ...topicQueries.list(semesterId ? { semesterId } : {}), select: mapTopics });
  useQueryError(topicsQuery.error, () => notify.error("Không thể tải đề tài"));
  const projects = useMemo(() => topicsQuery.data ?? [], [topicsQuery.data]);
  const isLoadingTopics = topicsQuery.isLoading;

  // Nhóm của mình (để biết trạng thái chọn đề tài), dùng chung bộ đệm với các trang nhóm.
  const membershipQuery = useQuery(groupQueries.membership());
  useQueryError(membershipQuery.error, (error) => logger.error("Failed to load group membership:", error));
  const membershipData = membershipQuery.data;
  const membership = {
    hasGroup: !!membershipData?.hasGroup,
    groupId: membershipData?.groupId || null,
    status: membershipData?.status || null,
  };
  const myGroupDetails = useQuery(groupQueries.detail(membership.groupId)).data ?? null;

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (majorFilter !== "all" && String(p.majorId) !== String(majorFilter)) return false;
      if (!q) return true;
      return [p.title, p.description, p.mentor, ...(p.topicSkills || [])].join(" ").toLowerCase().includes(q);
    });
  }, [projects, majorFilter, query]);

  // Độ phù hợp của từng đề tài với kỹ năng các thành viên đã vào nhóm (chỉ khi nhóm chưa có đề tài).
  const hasGroupTopic = Boolean(myGroupDetails?.topicId || myGroupDetails?.topic?.topicId);
  const matchQuery = useQuery({ ...matchingQueries.topics(membership.groupId), enabled: Boolean(membership.groupId) && !hasGroupTopic });
  const matches = useMemo(() => new Map((matchQuery.data ?? []).map((item) => [item.topicId, item.match])), [matchQuery.data]);
  const hasMatches = matches.size > 0;
  const [sortByMatch, setSortByMatch] = useState(true);
  const orderedTopics = useMemo(() => {
    if (!hasMatches || !sortByMatch) return filteredProjects;
    const percent = (topic) => matches.get(topic.topicId)?.matchPercent ?? -1;
    return [...filteredProjects].sort((a, b) => percent(b) - percent(a));
  }, [filteredProjects, matches, hasMatches, sortByMatch]);

  /** Số đề tài theo chuyên ngành: { [majorId]: số đề tài }, all = tổng. */
  const majorCounts = useMemo(
    () =>
      projects.reduce(
        (acc, p) => {
          if (p.majorId) acc[p.majorId] = (acc[p.majorId] || 0) + 1;
          acc.all += 1;
          return acc;
        },
        { all: 0 },
      ),
    [projects],
  );

  const getSelectionState = (topic) => getTopicSelectionState(topic, { membership, myGroupDetails, allProjects: projects });

  const openDetail = async (topic) => {
    if (!topic?.topicId) return;
    setDetail({ open: true, topic, loading: true });
    try {
      const fullTopic = await queryClient.fetchQuery(topicQueries.detail(topic.topicId));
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
        "Đề tài đã đóng",
        "Chỉ có thể chọn đề tài đang mở.",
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
      const myGroups = await queryClient.fetchQuery(groupQueries.mine());
      if (!myGroups.length) {
        notify.error("Không tìm thấy nhóm", "Vui lòng tạo hoặc tham gia một nhóm trước.");
        return;
      }
      const groupId = myGroups[0].id || myGroups[0].groupId;
      // Đề tài chỉ được gắn vào nhóm khi mentor chấp nhận lời mời (backend), nên ở đây chỉ gửi lời mời.
      const mentor = (topic.mentorsRaw || [])[0];
      if (!mentor) {
        notify.info("Không tìm thấy mentor", "Đề tài này không có mentor được gán");
        return;
      }
      await groupApi.inviteMentor(groupId, { mentorUserId: mentor.mentorId, topicId: topic.topicId || topic.id, message });
      // Nhóm có lời mời mentor đang chờ; trạng thái đề tài có thể đổi.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: groupKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: groupKeys.all(groupId) }),
        queryClient.invalidateQueries({ queryKey: topicKeys.all() }),
      ]);
      notify.success("Đã chọn đề tài", `Đã chọn "${topic.title}" và gửi lời mời tới mentor.`);
    } catch (error) {
      // Backend đã nói rõ lý do (đang có lời mời khác, ngoài giai đoạn chọn đề tài...), chỉ cần hiện nguyên văn.
      const description = error?.status === 403 ? "Chỉ trưởng nhóm mới chọn được đề tài." : getErrorMessage(error) || "Vui lòng thử lại.";
      notify.info("Không chọn được đề tài", description);
    } finally {
      setInvite(CLOSED_INVITE);
    }
  };

  return {
    isLoadingTopics,
    topics: orderedTopics,
    matchFor: (topic) => matches.get(topic.topicId) ?? null,
    hasMatches,
    sortByMatch,
    setSortByMatch,
    majors,
    majorFilter,
    setMajorFilter,
    majorCounts,
    /** Chuyên ngành của người dùng hiện tại (gợi ý lọc nhanh). */
    myMajorId: userInfo?.majorId || "",
    query,
    setQuery,
    totalTopics: projects.length,
    membership,
    myGroupDetails,
    hasGroupTopic,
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
