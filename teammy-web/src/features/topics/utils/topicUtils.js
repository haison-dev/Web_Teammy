/** Mùa học kỳ dạng chữ hoa đầu: "SPRING" → "Spring". */
export const formatSeason = (season) => {
  if (!season) return "";
  const map = { SPRING: "Spring", SUMMER: "Summer", FALL: "Fall" };
  const key = String(season).toUpperCase();
  return map[key] || String(season).charAt(0).toUpperCase() + String(season).slice(1).toLowerCase();
};

const uniqueGroups = (topic) => {
  const groups = topic?.groups || topic?.detail?.groups || [];
  return groups.filter((g, idx, arr) => arr.findIndex((item) => item.groupId === g.groupId) === idx);
};

/** Tên mentor của đề tài; không có danh sách mentor thì dùng trường mentor đơn. */
export const getMentorNames = (topic) => {
  const names = (topic?.mentors || []).map((m) => m.mentorName).filter(Boolean);
  if (names.length) return names;
  return topic?.mentor ? [topic.mentor] : [];
};

/**
 * Trạng thái chọn đề tài của nhóm sinh viên hiện tại.
 * - hasPendingInvitation: nhóm đang chờ mentor của đề tài này duyệt.
 * - groupHasAnyPending: nhóm đang chờ duyệt ở một đề tài khác.
 * - otherGroupsSelecting: các nhóm khác đang chờ duyệt đề tài này.
 * - canSelect: đề tài mở và nhóm không có lời mời nào đang chờ.
 */
export const getTopicSelectionState = (topic, { membership, myGroupDetails, allProjects = [] } = {}) => {
  const myGroupId = membership?.groupId || myGroupDetails?.groupId || myGroupDetails?.id;
  const groups = uniqueGroups(topic);
  const hasPendingInvitation = groups.find((g) => g.groupId === myGroupId)?.status === "pending_invitation";
  const groupHasAnyPending = allProjects.some(
    (p) =>
      p.topicId !== topic?.topicId &&
      (p.groups || p.detail?.groups || []).some((g) => g.groupId === myGroupId && g.status === "pending_invitation"),
  );
  const isOpen = String(topic?.status || topic?.tags?.[0] || "").toLowerCase() === "open";
  return {
    isOpen,
    groups,
    hasPendingInvitation,
    groupHasAnyPending,
    otherGroupsSelecting: groups.filter((g) => g.groupId !== myGroupId && g.status === "pending_invitation"),
    canSelect: isOpen && !hasPendingInvitation && !groupHasAnyPending,
  };
};

/** Mở tệp đính kèm trong tab mới để tải về. */
export const openFileLink = (url, fileName) => {
  if (!url) return;
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || "download";
  link.target = "_blank";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/** Nhãn trạng thái đề tài: "open" → Open, còn lại → Closed. */
export const getStatusLabel = (status, t) =>
  String(status || "").toLowerCase() === "open"
    ? (typeof t === "function" && t("open")) || "Open"
    : (typeof t === "function" && t("closed")) || "Closed";
