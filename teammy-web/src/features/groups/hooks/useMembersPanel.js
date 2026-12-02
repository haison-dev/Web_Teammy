import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { isGroupClosedStatus } from "@/features/groups/utils/groupStatusUtils";

const DETAIL_PAGE_SIZE = 10;
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

export const getMemberId = (member = {}) =>
  member.id || member.userId || member.userID || member.memberId || member.studentId || member.accountId || member.email || "";

const getTaskDate = (task) => task?.completedAt || task?.doneAt || task?.updatedAt || task?.createdAt || null;

/** Trạng thái chuẩn của task: "todo" | "in_progress" | "done" | giá trị khác. */
export const normalizeTaskStatus = (value) => {
  if (!value) return "";
  const normalized = value.toString().trim().toLowerCase().replace(/[\s_-]+/g, "_");
  if (["to_do", "todo"].includes(normalized)) return "todo";
  if (["in_progress", "inprogress"].includes(normalized)) return "in_progress";
  if (["done", "completed", "closed"].includes(normalized)) return "done";
  return normalized;
};

const getTaskStatus = (task) => {
  const status = normalizeTaskStatus(task?.status || task?.columnId || task?.state || task?.columnName || "");
  if (status) return status;
  return task?.completedAt || task?.doneAt ? "done" : "in_progress";
};

const getTaskPoints = (task) => {
  const raw = task?.points ?? task?.point ?? task?.storyPoints ?? task?.storyPoint ?? task?.story_points ?? task?.story_point ?? task?.complexity ?? task?.score ?? 0;
  return Number.isFinite(Number(raw)) ? Number(raw) : 0;
};

/** Khi chưa có điểm đóng góp từ API: tính % theo số task được gán trên bảng. */
const contributionsFromBoard = (board, members) => {
  const allTasks = Array.isArray(board?.columns)
    ? board.columns.flatMap((col) => col.tasks || [])
    : Object.values(board?.columns || {}).flatMap((col) => (Array.isArray(col.tasks) ? col.tasks : Object.values(col.tasks || {})));
  const total = allTasks.length || 1;
  const counts = {};
  allTasks.forEach((task) =>
    (task.assignees || []).forEach((a) => {
      const id = typeof a === "string" ? a : a?.userId || a?.id;
      if (id) counts[id] = (counts[id] || 0) + 1;
    }),
  );
  return members.map((member) => {
    const taskCount = counts[member.id || member.userId || member.email] || 0;
    return { ...member, taskCount, contribution: Math.round((taskCount / total) * 100) };
  });
};

/**
 * Danh sách thành viên và điểm đóng góp của nhóm.
 * - Quyền: canEditMembers (trưởng nhóm), canInviteAndAssign (thêm khi nhóm chưa đóng), canTransferLeader.
 * - memberStats: điểm từ API (contributionStats), nếu không có thì tính theo task trên bảng.
 * - summary: tổng điểm, số thành viên, task đã xong, task được gán.
 * - detail: ngăn chi tiết task của một thành viên (lọc, sắp xếp, phân trang 10).
 */
export const useMembersPanel = ({ groupMembers = [], group, currentUserEmail, contributionStats = [], board = null, onKickMember, onTransferLeader }) => {
  const navigate = useNavigate();
  const [openMenuId, setOpenMenuId] = useState(null);
  const [detailMember, setDetailMember] = useState(null);
  const [detailFilters, setDetailFilters] = useState({ search: "", status: "all", priority: "all", sort: "recent", dateRange: null });
  const [detailPage, setDetailPage] = useState(1);

  const canEditMembers = Boolean(group?.canEdit);
  const canInviteAndAssign = canEditMembers && !isGroupClosedStatus(group?.status);
  const semesterStartDate = group?.semester?.startDate || group?.semesterStartDate || group?.startDate || group?.start;
  const isInviteLockedBySemesterStart = Boolean(semesterStartDate && dayjs(semesterStartDate).isValid() && dayjs(semesterStartDate).isSame(dayjs(), "day"));

  const isCurrentUserLeader =
    (groupMembers.find((m) => (m.email || "").toLowerCase() === (currentUserEmail || "").toLowerCase())?.role || "").toLowerCase() === "leader";
  const isMemberLeader = (member) => (member.role || "").toLowerCase() === "leader";

  const memberStats = contributionStats.length ? contributionStats : board ? contributionsFromBoard(board, groupMembers) : groupMembers;

  const summary = {
    totalScore: memberStats.reduce((sum, m) => sum + (Number(m.scoreTotal) || 0), 0),
    teamCount: memberStats.length,
    tasksDone: memberStats.reduce((sum, m) => sum + (Number(m.tasks?.done) || 0), 0),
    totalAssigned: memberStats.reduce((sum, m) => sum + (Number(m.tasks?.assigned) || 0), 0),
  };

  const detailTasks = useMemo(() => {
    const tasks = detailMember?.taskDetails || [];
    const { search, status, priority, sort, dateRange } = detailFilters;
    const query = search.trim().toLowerCase();
    let results = tasks.filter(
      (task) =>
        (!query || (task?.title || "").toLowerCase().includes(query)) &&
        (status === "all" || getTaskStatus(task) === status) &&
        (priority === "all" || (task?.priority || "").toLowerCase() === priority),
    );
    if (Array.isArray(dateRange) && dateRange.length === 2) {
      const [start, end] = dateRange;
      results = results.filter((task) => {
        const date = getTaskDate(task) ? dayjs(getTaskDate(task)) : null;
        if (!date?.isValid()) return false;
        if (start && date.isBefore(dayjs(start).startOf("day"))) return false;
        if (end && date.isAfter(dayjs(end).endOf("day"))) return false;
        return true;
      });
    }
    if (sort === "points") results.sort((a, b) => getTaskPoints(b) - getTaskPoints(a));
    else if (sort === "priority") results.sort((a, b) => (PRIORITY_ORDER[(a?.priority || "").toLowerCase()] ?? 9) - (PRIORITY_ORDER[(b?.priority || "").toLowerCase()] ?? 9));
    else results.sort((a, b) => dayjs(getTaskDate(b) || 0).valueOf() - dayjs(getTaskDate(a) || 0).valueOf());
    return results;
  }, [detailMember, detailFilters]);

  /** Trạng thái có trong task của thành viên (cho bộ lọc). */
  const detailStatusOptions = useMemo(
    () => [...new Set((detailMember?.taskDetails || []).map((task) => normalizeTaskStatus(task?.columnName || task?.status || task?.columnId || task?.state || "")).filter(Boolean))],
    [detailMember],
  );

  const kickMember = async (member) => {
    await onKickMember?.(getMemberId(member), member.name || member.displayName || "this member");
    setOpenMenuId(null);
  };

  return {
    canEditMembers,
    canInviteAndAssign,
    isInviteLockedBySemesterStart,
    isCurrentUserLeader,
    isMemberLeader,
    canTransferLeaderTo: (member) => isCurrentUserLeader && !isMemberLeader(member),
    canKick: (member) => canEditMembers && !isMemberLeader(member),
    memberStats,
    summary,
    openMenuId,
    toggleMenu: (memberId) => setOpenMenuId((prev) => (prev === memberId ? null : memberId)),
    kickMember,
    transferLeader: (member) => {
      setOpenMenuId(null);
      onTransferLeader?.(member);
    },
    openProfile: (member = {}) => {
      const id = member.id || member.userId || member.userID || member.memberId || member.accountId || member.mentorId;
      if (id) navigate(`/profile/${id}`);
    },
    detail: {
      member: detailMember,
      open: (member) => {
        setDetailMember(member || null);
        setDetailFilters({ search: "", status: "all", priority: "all", sort: "recent", dateRange: null });
        setDetailPage(1);
      },
      close: () => setDetailMember(null),
      filters: detailFilters,
      setFilter: (name, value) => {
        setDetailFilters((prev) => ({ ...prev, [name]: value }));
        setDetailPage(1);
      },
      statusOptions: detailStatusOptions,
      tasks: detailTasks.slice((detailPage - 1) * DETAIL_PAGE_SIZE, detailPage * DETAIL_PAGE_SIZE),
      total: detailTasks.length,
      page: detailPage,
      setPage: setDetailPage,
      pageSize: DETAIL_PAGE_SIZE,
      getTaskDate,
    },
  };
};
