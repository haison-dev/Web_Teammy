import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { topicQueries } from "@/features/topics/api/topicQueries";
import { useSemesters } from "@/features/semesters/hooks/useSemesters";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { useQueryError } from "@/shared/hooks/useQueryError";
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

/** Nhãn trạng thái trên thẻ nhóm: ưu tiên trạng thái nhóm, sau đó tới tiến độ. */
const progressStatus = (groupStatus, progress) => {
  const status = String(groupStatus || "").toLowerCase();
  if (status === "closed") return { status: "Đã đóng", statusTone: "neutral" };
  if (status === "pending_close") return { status: "Chờ đóng nhóm", statusTone: "amber" };
  if (status === "recruiting") return { status: "Đang tuyển", statusTone: "green" };
  return progress >= 60 ? { status: "Đúng tiến độ", statusTone: "green" } : { status: "Cần chú ý", statusTone: "amber" };
};

/**
 * Nhóm mentor đang hướng dẫn: kèm tiến độ dự án, lọc theo học kỳ, tìm theo tên/đề tài/mô tả/chuyên ngành/học kỳ.
 * status: nhóm đã đóng hoặc chờ đóng hiện theo trạng thái; còn lại "Đúng tiến độ" khi tiến độ ≥ 60%, ngược lại "Cần chú ý".
 */
export const useMentorGroups = () => {
  const navigate = useNavigate();
  const [semesterId, setSemesterId] = useState("all");
  const [searchText, setSearchText] = useState("");

  const formatSemesterLabel = useCallback((value) => formatSemesterValue(value) || "Đang cập nhật", []);

  // Nhóm mình hướng dẫn + % tiến độ từng nhóm (mỗi nhóm một query, dùng chung bộ đệm với trang chi tiết).
  const mineQuery = useQuery(groupQueries.mine());
  const mine = useMemo(() => mineQuery.data ?? [], [mineQuery.data]);
  const progressQueries = useQueries({
    queries: mine.map((g) => ({ ...groupQueries.project(g.id), select: (report) => report?.project?.completionPercent ?? 0 })),
  });
  const progressKey = progressQueries.map((q) => q.data ?? 0).join("|");
  const groups = useMemo(
    () => mine.map((g, i) => ({ ...g, calculatedProgress: progressQueries[i]?.data ?? 0 })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mine, progressKey],
  );
  const loading = mineQuery.isLoading;

  const { semesters, isLoading: filtersLoading } = useSemesters();
  const semesterOptions = useMemo(
    () =>
      semesters
        .map((item) => ({ id: item.id || item.semesterId || item._id, label: formatSemesterLabel(item) }))
        .filter((item) => item.id && item.label),
    [semesters, formatSemesterLabel],
  );

  const normalized = useMemo(
    () =>
      groups.map((g) => {
        const semesterValue = formatSemesterValue(g.semesterLabel || g.semester || g.semesterName);
        const members = [g.leader, ...(g.members || [])].filter(Boolean);
        return {
          id: g.id,
          name: g.name || "Nhóm chưa đặt tên",
          topic: g.topic?.title || "Chưa có đề tài",
          topicDescription: g.topic?.description || g.description || "Chưa có mô tả",
          description: g.description || "Chưa có mô tả",
          members: g.currentMembers || 0,
          maxMembers: g.maxMembers || 5,
          progress: g.calculatedProgress || 0,
          ...progressStatus(g.status, g.calculatedProgress),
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
    [groups, formatSemesterLabel],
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
  const queryClient = useQueryClient();
  const [searchText, setSearchText] = useState("");
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [requestingGroup, setRequestingGroup] = useState(null);
  const [requestTopicId, setRequestTopicId] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [sendingRequest, setSendingRequest] = useState(false);
  const [topicSearch, setTopicSearch] = useState("");

  const recruitingQuery = useQuery(groupQueries.list({ status: "recruiting" }));
  const groups = recruitingQuery.data ?? [];
  const loading = recruitingQuery.isLoading;

  // Thành viên của nhóm đang xem, đề tài mở của mình khi gửi đề nghị: tải khi mở hộp thoại, lưu đệm.
  const membersQuery = useQuery({ ...groupQueries.members(selectedGroup?.id), enabled: Boolean(selectedGroup?.id) });
  useQueryError(membersQuery.error, () => notify.warning("Không tải được danh sách thành viên"));
  const groupMembers = membersQuery.data ?? [];
  const ownedTopicsQuery = useQuery({ ...topicQueries.ownedOpen(), enabled: Boolean(requestingGroup) });
  useQueryError(ownedTopicsQuery.error, () => notify.warning("Không tải được danh sách đề tài"));
  const ownedTopics = ownedTopicsQuery.data ?? [];

  const normalized = groups.map((g) => {
    const mentor = Array.isArray(g.mentors) ? g.mentors[0] : null;
    const mentorName = (mentor ? mentor.displayName || mentor.mentorName || mentor.name || "" : "") || g.mentorName || "";
    const skills = Array.isArray(g.skills) ? g.skills : [];
    return {
      id: g.id,
      name: g.name || "Nhóm chưa đặt tên",
      topic: g.topic?.title || "Chưa có đề tài",
      topicDescription: g.topic?.description || "",
      description: g.description || "Chưa có mô tả",
      members: g.currentMembers || 0,
      maxMembers: g.maxMembers || 5,
      progress: typeof g.projectProgress === "number" ? g.projectProgress : 0,
      deadline: g.semester?.endDate ? new Date(g.semester.endDate).toLocaleDateString("vi-VN") : "N/A",
      // Hiện tối đa 3 kỹ năng, phần còn lại gộp thành "+n".
      skills: skills.length > 3 ? [...skills.slice(0, 3), `+${skills.length - 3}`] : skills,
      expertiseNeeded: g.major?.majorName || "Chưa có chuyên ngành",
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

  const openGroupDetail = (group) => {
    if (group?.id) setSelectedGroup(group);
  };

  const openRequest = (group) => {
    if (!group?.id) return;
    setRequestingGroup(group);
    setRequestTopicId("");
    setRequestMessage("");
    setTopicSearch("");
  };

  const sendRequest = async () => {
    if (!requestingGroup?.id || !requestTopicId || !requestMessage.trim()) return;
    setSendingRequest(true);
    try {
      await groupApi.sendMentorRequest(requestingGroup.id, { topicId: requestTopicId, message: requestMessage.trim() });
      notify.success("Lời mời đã gửi");
      setRequestingGroup(null);
      queryClient.invalidateQueries({ queryKey: groupQueries.pendingRequests(requestingGroup.id).queryKey });
    } catch (error) {
      const detail = getErrorMessage(error);
      if (detail) notify.info(detail);
      else notify.info("Không thể gửi lời mời", "Vui lòng thử lại sau.");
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
    loadingGroupMembers: membersQuery.isLoading,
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
