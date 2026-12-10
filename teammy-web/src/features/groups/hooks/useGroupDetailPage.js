import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useAuthStore } from "@/features/auth/store/authStore";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { useGroupDetail } from "@/features/groups/hooks/useGroupDetail";
import { useGroupEditForm } from "@/features/groups/hooks/useGroupEditForm";
import { useGroupActivation } from "@/features/groups/hooks/useGroupActivation";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";
import logger from "@/shared/utils/logger";
import { isGroupClosedStatus } from "@/features/groups/utils/groupStatusUtils";

const CLOSE_ACTIONS = ["close_requested", "close_confirmed", "close_rejected"];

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
 * Trang chi tiết nhóm của sinh viên (/my-group/:id). Tab: overview, members, invitations (chỉ trưởng nhóm, lời mời
 * mentor đang chờ). Bảng công việc nằm ở workspace nên trang này không tải board/bình luận.
 * Dữ liệu lấy qua TanStack Query (useGroupDetail), dùng chung bộ đệm với workspace.
 * Tab đang mở được nhớ theo nhóm. Nhóm đã đóng thì chỉ xem (isReadOnly).
 */
export const useGroupDetailPage = () => {
  const { id } = useParams();
  const userInfo = useAuthStore((state) => state.userInfo);
  const queryClient = useQueryClient();

  const detail = useGroupDetail({ groupId: id, userInfo });
  const { group, setGroup, groupMembers, loading, fetchGroupDetail } = detail;
  const edit = useGroupEditForm({ group, groupMembers, userInfo, setGroup });
  const activation = useGroupActivation({ group, id, setGroup });

  const [activeTab, setActiveTab] = useState("overview");
  const [closeGroupModalOpen, setCloseGroupModalOpen] = useState(false);
  const [closeGroupLoading, setCloseGroupLoading] = useState(false);
  const lastHydratedIdRef = useRef(null);
  const lastCloseActionRef = useRef({ action: null, groupId: null, at: 0 });

  const groupStatus = group?.status || "";
  const isReadOnly = isGroupClosedStatus(groupStatus);

  const mentors = Array.isArray(group?.mentors) ? group.mentors : [];
  const mentor = mentors[0] || null;
  const currentEmail = (userInfo?.email || "").toLowerCase();
  const isLeader = groupMembers.some(
    (m) => (m.role || m.status || "").toLowerCase() === "leader" && (m.email || "").toLowerCase() === currentEmail,
  );
  const canViewRequests = isLeader || groupMembers.some(
    (member) => member.id === userInfo?.userId && ["leader", "member"].includes(member.role.toLowerCase()),
  );
  const isMentor = Boolean(mentor && currentEmail && (mentor.email || mentor.userEmail || "").toLowerCase() === currentEmail);

  // Không mời thêm vào đúng ngày học kỳ bắt đầu.
  const semesterStartDate = group?.semester?.startDate || group?.semesterStartDate || group?.startDate || group?.start;
  const isInviteLockedBySemesterStart = Boolean(semesterStartDate && dayjs(semesterStartDate).isValid() && dayjs(semesterStartDate).isSame(dayjs(), "day"));

  const tabs = useMemo(() => {
    const list = ["overview", "members"];
    if (isLeader && !isReadOnly) list.push("invitations");
    if (canViewRequests) list.push("requests", "deliverables");
    return list;
  }, [isLeader, isReadOnly, canViewRequests]);

  // Lời mời mentor đang chờ: chỉ tải khi mở tab, lần sau mở lại dùng bộ đệm.
  const pendingQuery = useQuery({
    ...groupQueries.pendingRequests(id),
    enabled: Boolean(id) && activeTab === "invitations",
    select: (list) => list.filter((x) => x.type === "mentor_invitation"),
  });

  // Realtime: nhóm được yêu cầu đóng / được duyệt / bị từ chối thì tải lại; bỏ qua sự kiện do chính mình vừa gây ra.
  useEffect(
    () =>
      realtimeClient.on("GroupStatusChanged", (payload) => {
        if (!payload?.groupId || String(payload.groupId) !== String(id)) return;
        if (["activated_by_moderator", "closed_by_moderator"].includes(payload.action)) {
          fetchGroupDetail();
          return;
        }
        if (!CLOSE_ACTIONS.includes(payload.action)) return;
        fetchGroupDetail();
        const last = lastCloseActionRef.current;
        if (last.action === payload.action && String(last.groupId) === String(payload.groupId) && Date.now() - last.at < 5000) return;
        lastCloseActionRef.current = { action: payload.action, groupId: payload.groupId, at: Date.now() };
        const messages = {
          close_requested: "Yêu cầu đóng nhóm đã được gửi thành công",
          close_confirmed: "Yêu cầu đóng nhóm đã được xác nhận thành công",
          close_rejected: "Yêu cầu đóng nhóm đã bị từ chối thành công",
        };
        notify.info(messages[payload.action], undefined, { duration: 3000 });
      }),
    [id, fetchGroupDetail],
  );

  // Khôi phục tab đã mở lần trước của nhóm này.
  useEffect(() => {
    if (!id || loading || lastHydratedIdRef.current === id) return;
    lastHydratedIdRef.current = id;
    const storedTab = readStorage(`mygroup:tab:${id}`);
    setActiveTab(storedTab && tabs.includes(storedTab) ? storedTab : "overview");
  }, [id, loading, tabs]);
  useEffect(() => {
    if (id) writeStorage(`mygroup:tab:${id}`, activeTab);
  }, [activeTab, id]);

  const requestClose = async () => {
    if (!id) return;
    setCloseGroupLoading(true);
    try {
      lastCloseActionRef.current = { action: "close_requested", groupId: id, at: Date.now() };
      await groupApi.close(id);
      notify.success("Yêu cầu đóng nhóm đã được gửi thành công");
      setCloseGroupModalOpen(false);
      await fetchGroupDetail();
    } catch (error) {
      logger.error("Failed to request close group:", error);
      notify.warning(getErrorMessage(error) || "Gửi yêu cầu đóng nhóm thất bại");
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
      // Tải lại cả lời mời đang chờ lẫn thông tin nhóm (mentor mới).
      await queryClient.invalidateQueries({ queryKey: groupKeys.all(id) });
    } catch (error) {
      notifyError(error);
    }
  };

  return {
    loading,
    group,
    // Đường dẫn tới không gian làm việc của nhóm này.
    workspacePath: `/my-group/${id}/workspace`,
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
    isInviteLockedBySemesterStart,
    pendingInvitations: pendingQuery.data || [],
    pendingLoading: pendingQuery.isFetching,
    respondMentorInvitation,
    closeGroupModalOpen,
    openCloseGroup: () => setCloseGroupModalOpen(true),
    closeCloseGroup: () => setCloseGroupModalOpen(false),
    closeGroupLoading,
    requestClose,
  };
};
