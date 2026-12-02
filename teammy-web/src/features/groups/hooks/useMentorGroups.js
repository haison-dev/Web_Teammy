import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { groupApi } from "@/features/groups/api/groupApi";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { topicApi } from "@/features/topics/api/topicApi";
import { projectReportApi } from "@/features/workspace/api/projectReportApi";
import { toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { formatSemesterValue, uniqueOptions } from "@/features/semesters/utils/semesterUtils";

const initials = (name) =>
  name
    ? name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "?";

/**
 * Nhóm mentor đang hướng dẫn: kèm tiến độ dự án, lọc theo học kỳ, tìm theo tên/đề tài/mô tả/chuyên ngành/học kỳ.
 * status: "Đúng tiến độ" khi tiến độ ≥ 60%, ngược lại "Cần theo dõi".
 */
export const useMentorGroups = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [semesterId, setSemesterId] = useState("all");
  const [semesterOptions, setSemesterOptions] = useState([]);
  const [filtersLoading, setFiltersLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const formatSemesterLabel = useCallback((value) => formatSemesterValue(value) || t("updating") || "Updating", [t]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const list = (await groupApi.listMine())?.data;
        setGroups(
          await Promise.all(
            (Array.isArray(list) ? list : []).map(async (g) => {
              try {
                const progress = (await projectReportApi.getProject(g.id))?.data?.project?.completionPercent ?? 0;
                return { ...g, calculatedProgress: progress };
              } catch {
                return { ...g, calculatedProgress: 0 };
              }
            }),
          ),
        );
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    setFiltersLoading(true);
    semesterApi
      .list()
      .then((res) =>
        setSemesterOptions(
          toList(res.data)
            .map((item) => ({ id: item.id || item.semesterId || item._id, label: formatSemesterLabel(item) }))
            .filter((item) => item.id && item.label),
        ),
      )
      .catch(() => setSemesterOptions([]))
      .finally(() => setFiltersLoading(false));
  }, [formatSemesterLabel]);

  const normalized = useMemo(
    () =>
      groups.map((g) => {
        const semesterValue = formatSemesterValue(g.semesterLabel || g.semester || g.semesterName);
        const members = [g.leader, ...(g.members || [])].filter(Boolean);
        return {
          id: g.id,
          name: g.name || t("unnamedGroup") || "Nhóm không tên",
          topic: g.topic?.title || t("noTopic") || "Chưa có topic",
          topicDescription: g.topic?.description || g.description || t("noDescription") || "Chưa có mô tả.",
          description: g.description || t("noDescription") || "Chưa có mô tả.",
          members: g.currentMembers || 0,
          maxMembers: g.maxMembers || 5,
          progress: g.calculatedProgress || 0,
          status: g.calculatedProgress >= 60 ? t("onTrack") || "Đúng tiến độ" : t("needAttention") || "Cần theo dõi",
          memberAvatars: members.slice(0, 4).map((m) => ({ name: m.displayName || "User", avatarUrl: m.avatarUrl, initials: initials(m.displayName) })),
          deadline: g.semester?.endDate ? new Date(g.semester.endDate).toLocaleDateString("vi-VN") : "N/A",
          semester: g.semester,
          semesterId:
            g.semesterId || g.semester?.id || g.semester?.semesterId || g.semester?.semester_id || g.semester?.semesterCode || g.semester?.code || semesterValue || "",
          semesterLabel: formatSemesterLabel(g.semester || semesterValue),
          major: g.major?.majorName || "N/A",
          skills: g.skills || [],
        };
      }),
    [groups, t, formatSemesterLabel],
  );

  const query = searchText.trim().toLowerCase();
  const filtered = normalized.filter(
    (group) =>
      (semesterId === "all" || String(group.semesterId) === String(semesterId)) &&
      (!query || [group.name, group.topic, group.description, group.major, group.semesterLabel].some((text) => (text || "").toLowerCase().includes(query))),
  );

  return {
    loading,
    groups: filtered,
    semesterId,
    setSemesterId,
    semesterOptions: semesterOptions.length > 0 ? semesterOptions : uniqueOptions(normalized.map((g) => ({ id: g.semesterId, label: g.semesterLabel })).filter((o) => o.id && o.label)),
    filtersLoading,
    searchText,
    setSearchText,
    openGroup: (groupId) => navigate(`/mentor/my-groups/${groupId}`),
  };
};

/**
 * Mentor tìm nhóm đang tuyển: xem chi tiết và thành viên, gửi đề nghị hướng dẫn kèm một đề tài của mình và lời nhắn.
 */
export const useMentorDiscoverGroups = () => {
  const { t } = useTranslation();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [groupMembers, setGroupMembers] = useState([]);
  const [loadingGroupMembers, setLoadingGroupMembers] = useState(false);
  const [requestingGroup, setRequestingGroup] = useState(null);
  const [ownedTopics, setOwnedTopics] = useState([]);
  const [requestTopicId, setRequestTopicId] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [sendingRequest, setSendingRequest] = useState(false);
  const [topicSearch, setTopicSearch] = useState("");

  useEffect(() => {
    setLoading(true);
    groupApi
      .listRecruiting()
      .then((res) => setGroups(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setGroups([]))
      .finally(() => setLoading(false));
  }, []);

  const normalized = groups.map((g) => {
    const mentor = Array.isArray(g.mentors) ? g.mentors[0] : null;
    const mentorName = (mentor ? mentor.displayName || mentor.mentorName || mentor.name || "" : "") || g.mentorName || "";
    const skills = Array.isArray(g.skills) ? g.skills : [];
    return {
      id: g.id,
      name: g.name || t("unnamedGroup") || "Nhóm không tên",
      topic: g.topic?.title || t("noTopic") || "Chưa có topic",
      topicDescription: g.topic?.description || "",
      description: g.description || t("noDescription") || "Chưa có mô tả.",
      members: g.currentMembers || 0,
      maxMembers: g.maxMembers || 5,
      progress: typeof g.projectProgress === "number" ? g.projectProgress : 0,
      deadline: g.semester?.endDate ? new Date(g.semester.endDate).toLocaleDateString("vi-VN") : "N/A",
      // Hiện tối đa 3 kỹ năng, phần còn lại gộp thành "+n".
      skills: skills.length > 3 ? [...skills.slice(0, 3), `+${skills.length - 3}`] : skills,
      expertiseNeeded: g.major?.majorName || t("noExpertiseNeeded") || "Chưa xác định",
      topicSkills: Array.isArray(g.topic?.skills) ? g.topic.skills : [],
      mentorName,
      mentorAvatarUrl: (mentor ? mentor.avatarUrl || mentor.avatar || mentor.profilePicture || "" : "") || "",
      hasTopic: !!g.topic,
      hasMentor: !!mentorName,
      status: g.status || "active",
    };
  });

  const query = searchText.toLowerCase();
  const filteredGroups = normalized.filter((g) => [g.name, g.topic, g.expertiseNeeded].some((text) => text.toLowerCase().includes(query)));

  const openGroupDetail = async (group) => {
    if (!group?.id) return;
    setSelectedGroup(group);
    setGroupMembers([]);
    setLoadingGroupMembers(true);
    try {
      const res = await groupApi.listMembers(group.id);
      setGroupMembers(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setGroupMembers([]);
      notify.warning(t("loadGroupMembersFailed") || "Không tải được danh sách thành viên");
    } finally {
      setLoadingGroupMembers(false);
    }
  };

  const openRequest = async (group) => {
    if (!group?.id) return;
    setRequestingGroup(group);
    setRequestTopicId("");
    setRequestMessage("");
    setTopicSearch("");
    try {
      const res = await topicApi.listOwnedOpen();
      setOwnedTopics(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setOwnedTopics([]);
      notify.warning(t("loadTopicsFailed") || "Không tải được danh sách topics");
    }
  };

  const sendRequest = async () => {
    if (!requestingGroup?.id || !requestTopicId || !requestMessage.trim()) return;
    setSendingRequest(true);
    try {
      await groupApi.sendMentorRequest(requestingGroup.id, { topicId: requestTopicId, message: requestMessage.trim() });
      notify.success(t("inviteSent") || "Mentor request sent");
      setRequestingGroup(null);
    } catch (error) {
      const detail = getErrorMessage(error);
      if (detail) notify.info(detail);
      else notify.info(t("inviteFailed") || "Failed to send mentor request", t("pleaseTryAgainLater") || "Please try again later");
    } finally {
      setSendingRequest(false);
    }
  };

  const topicQuery = topicSearch.trim().toLowerCase();

  return {
    loading,
    groups: filteredGroups,
    searchText,
    setSearchText,
    selectedGroup,
    groupMembers,
    loadingGroupMembers,
    openGroupDetail,
    closeGroupDetail: () => setSelectedGroup(null),
    requestingGroup,
    openRequest,
    closeRequest: () => setRequestingGroup(null),
    ownedTopics: topicQuery ? ownedTopics.filter((topic) => (topic.title || "").toLowerCase().includes(topicQuery)) : ownedTopics,
    topicSearch,
    setTopicSearch,
    requestTopicId,
    setRequestTopicId,
    requestMessage,
    setRequestMessage,
    canSendRequest: Boolean(requestingGroup?.id && requestTopicId && requestMessage.trim()),
    sendingRequest,
    sendRequest,
  };
};
