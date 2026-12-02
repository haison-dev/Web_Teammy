import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useAuthStore } from "@/features/auth/store/authStore";
import { groupApi } from "@/features/groups/api/groupApi";
import { projectReportApi } from "@/features/workspace/api/projectReportApi";
import { useKanbanBoard } from "@/features/workspace/hooks/useKanbanBoard";
import { useKanbanColumns } from "@/features/workspace/hooks/useKanbanColumns";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import logger from "@/shared/utils/logger";
import { isPendingCloseStatus, mergeContributionScores } from "@/features/groups/utils/groupStatusUtils";

export const MENTOR_GROUP_TABS = ["overview", "contributions", "workspace", "feedback"];
export const MENTOR_WORKSPACE_TABS = ["kanban", "backlog", "milestones", "reports"];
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
    // Bỏ qua: chỉ mất việc nhớ tab.
  }
};

const MEMBER_AVATAR_FIELDS = ["avatarUrl", "avatarURL", "avatar_url", "avatar", "imageUrl", "imageURL", "image_url", "photoURL", "photoUrl", "photo_url", "profileImage"];
const toMember = (m) => ({
  id: m.id || m.memberId || m.userId || m.userID || m.accountId || "",
  name: m.displayName || m.name || "",
  email: m.email || "",
  role: m.role || m.status || "",
  joinedAt: m.joinedAt,
  avatarUrl:
    MEMBER_AVATAR_FIELDS.map((key) => m[key]).find(Boolean) ||
    m.user?.avatarUrl || m.user?.avatar || m.user?.photoURL || m.user?.photoUrl || m.user?.imageUrl || m.user?.profileImage || "",
  assignedRoles: m.assignedRoles || [],
});

/**
 * Trang chi tiết nhóm của mentor (/mentor/my-groups/:id): chỉ xem workspace, xem điểm đóng góp, gửi phản hồi,
 * duyệt hoặc từ chối yêu cầu đóng nhóm. Mentor không được phân công cho nhóm thì chuyển về danh sách nhóm.
 */
export const useMentorGroupDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const userInfo = useAuthStore((state) => state.userInfo);
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("overview");
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState("kanban");
  const [groupDetail, setGroupDetail] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [closeGroupModalOpen, setCloseGroupModalOpen] = useState(false);
  const [closeGroupLoading, setCloseGroupLoading] = useState(false);
  const [contributionScores, setContributionScores] = useState([]);
  const [scoreRange, setScoreRange] = useState({ from: dayjs().format("YYYY-MM-DD"), to: dayjs().format("YYYY-MM-DD") });
  const lastHydratedIdRef = useRef(null);
  const lastCloseActionRef = useRef({ action: null, groupId: null, at: 0 });

  const groupStatus = groupDetail?.status || "";
  const isGroupClosed = groupStatus.toLowerCase().includes("closed");
  const board = useKanbanBoard(id, { skipApiCalls: isGroupClosed, groupStatus });
  const kanban = useKanbanColumns({ groupId: id, board, readOnly: true });

  const fetchGroupDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      setGroupDetail((await groupApi.getById(id))?.data || null);
    } catch (error) {
      logger.error("Failed to fetch group detail:", error);
      setGroupDetail(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchContributionScores = useCallback(
    async (range) => {
      if (!id) return;
      try {
        const payload = (await projectReportApi.getContributionScores(id, { From: range.from, To: range.to, ...SCORE_WEIGHTS })).data;
        setContributionScores(Array.isArray(payload?.members) ? payload.members : []);
      } catch (error) {
        logger.error("Failed to fetch contribution scores:", error);
        setContributionScores([]);
      }
    },
    [id],
  );

  useEffect(() => {
    fetchGroupDetail();
    groupApi
      .listMembers(id)
      .then((res) => setMembers((Array.isArray(res?.data) ? res.data : []).map(toMember)))
      .catch((error) => {
        logger.error("Failed to fetch group members:", error);
        setMembers([]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    fetchContributionScores(scoreRange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchContributionScores]);

  // Khôi phục tab đã mở của nhóm này.
  useEffect(() => {
    if (!id || loading || lastHydratedIdRef.current === id) return;
    lastHydratedIdRef.current = id;
    const storedTab = readStorage(`mentor-group:tab:${id}`);
    const storedWorkspaceTab = readStorage(`mentor-group:workspaceTab:${id}`);
    setActiveTab(MENTOR_GROUP_TABS.includes(storedTab) ? storedTab : "overview");
    setActiveWorkspaceTab(MENTOR_WORKSPACE_TABS.includes(storedWorkspaceTab) ? storedWorkspaceTab : "kanban");
  }, [id, loading]);
  useEffect(() => {
    if (id) writeStorage(`mentor-group:tab:${id}`, activeTab);
  }, [activeTab, id]);
  useEffect(() => {
    if (id) writeStorage(`mentor-group:workspaceTab:${id}`, activeWorkspaceTab);
  }, [activeWorkspaceTab, id]);

  useEffect(
    () =>
      realtimeClient.on("GroupStatusChanged", (payload) => {
        if (!payload?.groupId || String(payload.groupId) !== String(id) || !CLOSE_ACTIONS.includes(payload.action)) return;
        fetchGroupDetail();
        const last = lastCloseActionRef.current;
        if (last.action === payload.action && String(last.groupId) === String(payload.groupId) && Date.now() - last.at < 5000) return;
        lastCloseActionRef.current = { action: payload.action, groupId: payload.groupId, at: Date.now() };
        const messages = {
          close_requested: t("closeGroupRequested") || "Close group requested",
          close_confirmed: t("closeGroupConfirmed") || "Close group confirmed",
          close_rejected: t("closeGroupRejected") || "Close group rejected",
        };
        notify.info(messages[payload.action]);
      }),
    [id, fetchGroupDetail, t],
  );

  const mentors = Array.isArray(groupDetail?.mentors) ? groupDetail.mentors : [];
  const currentEmail = (userInfo?.email || "").toLowerCase();
  const isMentor = Boolean(currentEmail && mentors.some((m) => (m.email || m.userEmail || "").toLowerCase() === currentEmail));

  // Không phải mentor của nhóm thì quay về danh sách nhóm.
  useEffect(() => {
    if (groupDetail && currentEmail && mentors.length > 0 && !isMentor) navigate("/mentor/my-groups");
  }, [groupDetail, currentEmail, mentors.length, isMentor, navigate]);

  const resolveClose = async (accept) => {
    if (!id) return;
    setCloseGroupLoading(true);
    try {
      lastCloseActionRef.current = { action: accept ? "close_confirmed" : "close_rejected", groupId: id, at: Date.now() };
      await (accept ? groupApi.confirmClose(id) : groupApi.rejectClose(id));
      notify.success(
        accept
          ? t("closeGroupConfirmed") || "Group close request confirmed successfully"
          : t("closeGroupRejected") || "Group close request rejected successfully",
      );
      setCloseGroupModalOpen(false);
      await fetchGroupDetail();
    } catch (error) {
      logger.error("Failed to resolve close group:", error);
      notify.warning(
        getErrorMessage(error) ||
          (accept ? t("failedToConfirmClose") || "Failed to confirm close group" : t("failedToRejectClose") || "Failed to reject close group"),
      );
    } finally {
      setCloseGroupLoading(false);
    }
  };

  const recentActivity = Object.values(board.filteredColumns || {})
    .flat()
    .filter(Boolean)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
    .slice(0, 4);

  return {
    loading,
    groupId: id,
    groupDetail,
    groupName: groupDetail?.name || `Group #${id}`,
    groupStatus,
    overview: groupDetail
      ? {
          title: groupDetail.name || `Group #${id}`,
          statusText: groupDetail.status,
          topicName: groupDetail.topic?.title || groupDetail.topicTitle || groupDetail.topicName,
          field: groupDetail.major?.majorName,
          maxMembers: groupDetail.maxMembers || 5,
          memberCount: groupDetail.currentMembers || members.length,
          progress: typeof groupDetail.projectProgress === "number" ? groupDetail.projectProgress : 0,
          semester: groupDetail.semester && `${groupDetail.semester.season || ""} ${groupDetail.semester.year || ""}`.trim(),
          end: groupDetail.semester?.endDate,
        }
      : null,
    descriptionText: (groupDetail?.description || "").trim(),
    groupSkills: Array.isArray(groupDetail?.skills) ? groupDetail.skills : [],
    members,
    mentors,
    mentor: mentors[0] || null,
    isMentor,
    activeTab,
    setActiveTab,
    activeWorkspaceTab,
    setActiveWorkspaceTab,
    board,
    kanban,
    recentActivity,
    contributionStats: mergeContributionScores(contributionScores, members),
    scoreRange,
    setScoreRange: (from, to) => {
      const next = { from: from || scoreRange.from, to: to || scoreRange.to };
      setScoreRange(next);
      fetchContributionScores(next);
    },
    /** Mentor chỉ duyệt đóng nhóm khi nhóm đang chờ đóng. */
    canResolveClose: isMentor && isPendingCloseStatus(groupStatus),
    closeGroupModalOpen,
    openCloseGroup: () => setCloseGroupModalOpen(true),
    closeCloseGroup: () => setCloseGroupModalOpen(false),
    closeGroupLoading,
    confirmClose: () => resolveClose(true),
    rejectClose: () => resolveClose(false),
  };
};
