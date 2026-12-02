import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { groupApi } from "@/features/groups/api/groupApi";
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
  const { t } = useTranslation();
  const [filters, setFilters] = useState({ status: "All Status", major: "All Major", search: "" });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [current, setCurrent] = useState(null);
  const { majors } = useMajors({ onError: () => notify.error(t("failedLoadMajors") || "Failed to load majors") });

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    groupApi
      .list()
      .then((res) => mounted && setRows((Array.isArray(res?.data) ? res.data : []).map(toGroupRow)))
      .catch(() => notify.error(t("failedLoadGroups") || "Failed to load groups"))
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [t]);

  const openDetail = async (record) => {
    try {
      const res = await groupApi.getById(record.key);
      if (res?.data) setCurrent(res.data);
    } catch {
      notify.error(t("failedLoadGroupDetail") || "Failed to load group detail");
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
