import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import dayjs from "dayjs";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useAuthStore } from "@/features/auth/store/authStore";
import { groupApi } from "@/features/groups/api/groupApi";
import { projectReportApi } from "@/features/workspace/api/projectReportApi";
import { useGroupDetail } from "@/features/groups/hooks/useGroupDetail";
import { useGroupEditForm } from "@/features/groups/hooks/useGroupEditForm";
import { useGroupActivation } from "@/features/groups/hooks/useGroupActivation";
import { useKanbanBoard } from "@/features/workspace/hooks/useKanbanBoard";
import { useTaskListView } from "@/features/workspace/hooks/useTaskListView";
import { useKanbanColumns } from "@/features/workspace/hooks/useKanbanColumns";
import { useColumnForm } from "@/features/workspace/hooks/useColumnForm";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";
import logger from "@/shared/utils/logger";
import { isGroupClosedStatus, mergeContributionScores, toGroupFileItem, WORKSPACE_TABS } from "@/features/groups/utils/groupStatusUtils";

const CLOSE_ACTIONS = ["close_requested", "close_confirmed", "close_rejected"];
const SCORE_WEIGHTS = { High: 5, Medium: 3, Low: 1 };

const readStorage = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Không lưu được tab đang mở thì lần sau mở tab mặc định.
  }
};

/**
 * Trang chi tiết nhóm của sinh viên (/my-group/:id). Tab: overview, members (điểm đóng góp), invitations (chỉ trưởng nhóm,
 * lời mời mentor đang chờ), workspace (kanban/list/backlog/milestones/timeline/reports), feedback, posts, files.
 * Tab đang mở được nhớ theo nhóm. Nhóm đã đóng thì chỉ xem (isReadOnly).
 * Các tab con dùng hook riêng: useBacklog, useMilestones, useTimeline, useProjectReport, useFeedbackTab, useTaskDetail.
 */
export const useGroupDetailPage = () => {
  const { id } = useParams();
  const { t } = useTranslation();
  const userInfo = useAuthStore((state) => state.userInfo);

  const detail = useGroupDetail({ groupId: id, t, userInfo });
  const { group, setGroup, groupMembers, groupFiles, loading, loadGroupFiles, fetchCompletionPercent, fetchGroupDetail } = detail;
  const edit = useGroupEditForm({ group, groupMembers, userInfo, t, setGroup });
  const activation = useGroupActivation({ group, t, id, setGroup });

  const [activeTab, setActiveTab] = useState("overview");
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState("kanban");
  const [pendingInvitations, setPendingInvitations] = useState([]);
  const [pendingLoading, setPendingLoading] = useState(false);
  const [closeGroupModalOpen, setCloseGroupModalOpen] = useState(false);
  const [closeGroupLoading, setCloseGroupLoading] = useState(false);
  const [contributionScores, setContributionScores] = useState([]);
  const [scoreRange, setScoreRange] = useState({ from: dayjs().format("YYYY-MM-DD"), to: dayjs().format("YYYY-MM-DD") });
  const lastHydratedIdRef = useRef(null);
  const lastCloseActionRef = useRef({ action: null, groupId: null, at: 0 });

  const groupStatus = group?.status || "";
  const isReadOnly = isGroupClosedStatus(groupStatus);

  const board = useKanbanBoard(id);
  const listView = useTaskListView({ groupId: id, enabled: activeWorkspaceTab === "list", board });
  const kanban = useKanbanColumns({ groupId: id, board, readOnly: isReadOnly });
  const columnForm = useColumnForm({ createColumn: board.createColumn, columnCount: Object.keys(board.columnMeta || {}).length });

  const mentors = Array.isArray(group?.mentors) ? group.mentors : [];
  const mentor = mentors[0] || null;
  const currentEmail = (userInfo?.email || "").toLowerCase();
  const isLeader = groupMembers.some(
    (m) => (m.role || m.status || "").toLowerCase() === "leader" && (m.email || "").toLowerCase() === currentEmail,
  );
  const isMentor = Boolean(mentor && currentEmail && (mentor.email || mentor.userEmail || "").toLowerCase() === currentEmail);

  // Không mời thêm vào đúng ngày học kỳ bắt đầu.
  const semesterStartDate = group?.semester?.startDate || group?.semesterStartDate || group?.startDate || group?.start;
  const isInviteLockedBySemesterStart = Boolean(semesterStartDate && dayjs(semesterStartDate).isValid() && dayjs(semesterStartDate).isSame(dayjs(), "day"));

  const tabs = useMemo(() => {
    const list = ["overview", "members"];
    if (isLeader && !isReadOnly) list.push("invitations");
    return [...list, "workspace", "feedback", "posts", "files"];
  }, [isLeader, isReadOnly]);

  const loadPendingInvitations = async () => {
    if (!id) return;
    setPendingLoading(true);
    try {
      const list = toList((await groupApi.listPendingRequests(id))?.data);
      setPendingInvitations(list.filter((x) => x.type === "mentor_invitation"));
    } catch {
      setPendingInvitations([]);
    } finally {
      setPendingLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "files") loadGroupFiles();
    if (activeTab === "invitations") loadPendingInvitations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, activeTab]);

  // Realtime: nhóm được yêu cầu đóng / được duyệt / bị từ chối thì tải lại; bỏ qua sự kiện do chính mình vừa gây ra.
  useEffect(
    () =>
      realtimeClient.on("GroupStatusChanged", (payload) => {
        if (!payload?.groupId || String(payload.groupId) !== String(id) || !CLOSE_ACTIONS.includes(payload.action)) return;
        fetchGroupDetail({ force: true });
        const last = lastCloseActionRef.current;
        if (last.action === payload.action && String(last.groupId) === String(payload.groupId) && Date.now() - last.at < 5000) return;
        lastCloseActionRef.current = { action: payload.action, groupId: payload.groupId, at: Date.now() };
        const messages = {
          close_requested: t("closeGroupRequested") || "Close group requested",
          close_confirmed: t("closeGroupConfirmed") || "Close group confirmed",
          close_rejected: t("closeGroupRejected") || "Close group rejected",
        };
        notify.info(messages[payload.action], undefined, { duration: 3000 });
      }),
    [id, fetchGroupDetail, t],
  );

  const fetchContributionScores = async (range) => {
    if (!id) return;
    try {
      const payload = (await projectReportApi.getContributionScores(id, { From: range.from, To: range.to, ...SCORE_WEIGHTS })).data;
      setContributionScores(Array.isArray(payload?.members) ? payload.members : []);
    } catch {
      setContributionScores([]);
    }
  };

  useEffect(() => {
    fetchContributionScores(scoreRange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Tiến độ dự án cập nhật lại mỗi khi bảng công việc đổi.
  useEffect(() => {
    if (board.filteredColumns) fetchCompletionPercent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board.filteredColumns]);

  // Khôi phục tab đã mở lần trước của nhóm này.
  useEffect(() => {
    if (!id || loading || lastHydratedIdRef.current === id) return;
    lastHydratedIdRef.current = id;
    const storedTab = readStorage(`mygroup:tab:${id}`);
    const storedWorkspaceTab = readStorage(`mygroup:workspaceTab:${id}`);
    setActiveTab(storedTab && tabs.includes(storedTab) ? storedTab : "overview");
    setActiveWorkspaceTab(storedWorkspaceTab && WORKSPACE_TABS.includes(storedWorkspaceTab) ? storedWorkspaceTab : "kanban");
  }, [id, loading, tabs]);
  useEffect(() => {
    if (id) writeStorage(`mygroup:tab:${id}`, activeTab);
  }, [activeTab, id]);
  useEffect(() => {
    if (id) writeStorage(`mygroup:workspaceTab:${id}`, activeWorkspaceTab);
  }, [activeWorkspaceTab, id]);

  const requestClose = async () => {
    if (!id) return;
    setCloseGroupLoading(true);
    try {
      lastCloseActionRef.current = { action: "close_requested", groupId: id, at: Date.now() };
      await groupApi.close(id);
      notify.success(t("closeGroupRequested") || "Close group request sent successfully");
      setCloseGroupModalOpen(false);
      await fetchGroupDetail({ force: true });
    } catch (error) {
      logger.error("Failed to request close group:", error);
      notify.warning(getErrorMessage(error) || t("failedToRequestClose") || "Failed to request close group");
    } finally {
      setCloseGroupLoading(false);
    }
  };

  /** Trưởng nhóm chấp nhận/từ chối lời mời mentor (mentor tự đề nghị hướng dẫn). */
  const respondMentorInvitation = async (action, invite) => {
    if (!id || !invite?.id) return;
    try {
      if (action === "accept") await groupApi.acceptJoinRequest(id, invite.id, { type: "mentor_invitation" });
      else await groupApi.rejectJoinRequest(id, invite.id, { type: "mentor_invitation" });
      await loadPendingInvitations();
      await fetchGroupDetail({ force: true });
    } catch (error) {
      notifyError(error);
    }
  };

  const recentActivity = Object.values(board.filteredColumns || {})
    .flat()
    .filter(Boolean)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
    .slice(0, 4);

  return {
    loading,
    group,
    groupStatus,
    isReadOnly,
    isLeader,
    isMentor,
    mentor,
    descriptionText: (group?.description || "").trim(),
    detail,
    edit,
    activation,
    tabs,
    activeTab,
    setActiveTab,
    activeWorkspaceTab,
    setActiveWorkspaceTab,
    board,
    listView,
    kanban,
    columnForm,
    /** Truyền vào useTaskDetail để sửa task cũng cập nhật dạng danh sách. */
    taskBoard: listView.boardWithListSync,
    recentActivity,
    isInviteLockedBySemesterStart,
    pendingInvitations,
    pendingLoading,
    respondMentorInvitation,
    contributionStats: mergeContributionScores(contributionScores, groupMembers),
    scoreRange,
    /** Đổi khoảng ngày tính điểm đóng góp ("YYYY-MM-DD"). */
    setScoreRange: (from, to) => {
      const next = { from: from || scoreRange.from, to: to || scoreRange.to };
      setScoreRange(next);
      fetchContributionScores(next);
    },
    files: (groupFiles || []).map(toGroupFileItem),
    closeGroupModalOpen,
    openCloseGroup: () => setCloseGroupModalOpen(true),
    closeCloseGroup: () => setCloseGroupModalOpen(false),
    closeGroupLoading,
    requestClose,
  };
};
