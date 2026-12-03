import { useMemo, useState } from "react";
import dayjs from "dayjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { notify } from "@/shared/feedback/feedbackStore";

const NOT_ASSIGNED = "Not Assigned";

const toGroupRow = (g, idx) => {
  const mentorObj = g?.mentor ?? (Array.isArray(g?.mentors) && g.mentors.length > 0 ? g.mentors[0] : null);
  const mentor =
    (typeof mentorObj === "string" ? mentorObj : null) ||
    mentorObj?.displayName || mentorObj?.fullName || mentorObj?.name || mentorObj?.mentorName || mentorObj?.email ||
    g?.mentorName ||
    NOT_ASSIGNED;
  const members = Number.isFinite(Number(g?.currentMembers)) ? g.currentMembers : 0;
  const capacity = Number.isFinite(Number(g?.maxMembers)) ? g.maxMembers : 5;
  return {
    key: String(g?.groupId || g?.id || `G-${idx + 1}`),
    groupName: g?.name || g?.title || `Group ${idx + 1}`,
    topic: g?.topic?.title || g?.topicTitle || NOT_ASSIGNED,
    mentor,
    members,
    capacity,
    isFull: members >= capacity,
    major: g?.field || g?.major?.majorName || g?.major?.name || (typeof g?.major === "string" ? g.major : "") || "",
    status: typeof g?.status === "string" && g.status ? g.status.charAt(0).toUpperCase() + g.status.slice(1) : "Active",
    membersDetail: Array.isArray(g?.memberPreview) ? g.memberPreview : [],
    raw: g,
  };
};

/** Thông tin chi tiết nhóm cho moderator (modal). */
export const getModeratorGroupSummary = (group) => {
  if (!group) return null;
  const mentors = Array.isArray(group.mentors) && group.mentors.length ? group.mentors : group.mentor ? [group.mentor] : [];
  const deadline = group.semester ? dayjs(group.semester.endDate) : null;
  const members = group.members || [];
  return {
    name: group.groupName || group.name || "",
    status: (group.status || "active").toUpperCase(),
    topic: group.topic?.title || NOT_ASSIGNED,
    majorName: group.major?.majorName || "",
    mentors,
    leader: group.leader || null,
    members,
    semester: group.semester || null,
    currentMembers: group.currentMembers || members.length,
    maxMembers: group.maxMembers || 5,
    description: group.description || "No description available.",
    daysLeft: deadline ? deadline.diff(dayjs(), "day") : null,
    /** Bỏ dấu nháy thừa ở đầu/cuối URL ảnh. */
    cleanAvatarUrl: (url) => (url ? url.replace(/^"+|"+$/g, "").trim() : undefined),
  };
};

/**
 * Quản lý nhóm (moderator): danh sách nhóm, lọc theo trạng thái/chuyên ngành, tìm theo tên nhóm hoặc mentor, xem chi tiết.
 */
export const useGroupManagement = () => {
  const [filters, setFilters] = useState({ status: "All Status", major: "All Major", search: "" });
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState(null);
  const { majors } = useMajors({ onError: () => notify.error("Không thể tải chuyên ngành") });

  const groupsQuery = useQuery(groupQueries.list());
  useQueryError(groupsQuery.error, () => notify.error("Không thể tải danh sách nhóm"));
  const rows = useMemo(() => (groupsQuery.data ?? []).map(toGroupRow), [groupsQuery.data]);
  const loading = groupsQuery.isLoading;

  const openDetail = async (record) => {
    try {
      // Dùng bộ đệm chi tiết nhóm: mở lại cùng nhóm không gọi API.
      const data = await queryClient.fetchQuery(groupQueries.detail(record.key));
      if (data) setCurrent(data);
    } catch {
      notify.error("Không thể tải chi tiết nhóm");
    }
  };

  const search = filters.search.toLowerCase();
  return {
    loading,
    groups: rows.filter(
      (item) =>
        (item.groupName.toLowerCase().includes(search) || item.mentor.toLowerCase().includes(search)) &&
        (filters.major === "All Major" || item.major === filters.major) &&
        (filters.status === "All Status" || item.status === filters.status),
    ),
    majors,
    filters,
    setFilter: (name, value) => setFilters((prev) => ({ ...prev, [name]: value })),
    current,
    detail: getModeratorGroupSummary(current),
    openDetail,
    closeDetail: () => setCurrent(null),
  };
};
