import { useEffect, useMemo, useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { normalizeGroup, mapPendingRequest } from "@/features/groups/utils/groupUtils";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { useInvitationStore } from "@/features/invitations/store/invitationStore";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { useRealtimeEvent, useRealtimeStatus } from "@/shared/realtime/useRealtime";

const EMPTY = [];
const isApplication = (item) => item.type === "application" || !item.type;
const isInvitation = (item) => item.type === "invitation" || item.type === "mentor_invitation";

/**
 * Trang "Nhóm của tôi": nhóm của mình kèm % tiến độ, đơn ứng tuyển chờ duyệt và lời mời mentor của các nhóm mình làm trưởng.
 * Dữ liệu qua TanStack Query: mỗi nhóm một query tiến độ / đơn chờ, dùng chung bộ đệm với trang chi tiết nhóm.
 * Đơn mới qua realtime (store) được gộp vào; sự kiện PendingUpdated làm mới đơn chờ của nhóm đó.
 */
export const useMyGroups = (navigate) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("groups");
  const [acceptingInvitationId, setAcceptingInvitationId] = useState(null);
  const [rejectingInvitationId, setRejectingInvitationId] = useState(null);

  const applications = useInvitationStore((state) => state.applications);
  const removeApplication = useInvitationStore((state) => state.removeApplication);
  const isConnected = useRealtimeStatus();

  const groupsQuery = useQuery(groupQueries.mine());
  const baseGroups = useMemo(() => (groupsQuery.data ?? EMPTY).map((g, idx) => normalizeGroup(g, idx)), [groupsQuery.data]);
  const leaderGroups = useMemo(() => baseGroups.filter((g) => g.isLeader), [baseGroups]);

  // % hoàn thành của từng nhóm (lỗi thì giữ progress gốc).
  const progressQueries = useQueries({
    queries: baseGroups.map((g) => ({
      ...groupQueries.project(g.id),
      select: (report) => report?.project?.completionPercent,
    })),
  });
  const groups = useMemo(
    () => baseGroups.map((g, i) => (progressQueries[i]?.data != null ? { ...g, progress: progressQueries[i].data } : g)),
    // progressQueries là mảng mới mỗi lần render: so theo dữ liệu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseGroups, progressQueries.map((q) => q.data).join("|")],
  );

  // Đơn chờ của các nhóm mình làm trưởng.
  const pendingQueries = useQueries({ queries: leaderGroups.map((g) => groupQueries.pendingRequests(g.id)) });
  const pendingLoading = pendingQueries.some((q) => q.isLoading);
  const pendingDataKey = pendingQueries.map((q) => q.dataUpdatedAt).join("|");

  const { pendingByGroup, invitations } = useMemo(() => {
    const byGroup = {};
    let allInvitations = [];
    leaderGroups.forEach((group, i) => {
      const list = pendingQueries[i]?.data ?? EMPTY;
      const apps = list.filter(isApplication);
      if (apps.length > 0) byGroup[group.id] = apps.map(mapPendingRequest);
      allInvitations = allInvitations.concat(list.filter(isInvitation).map((inv) => ({ ...inv, groupId: group.id })));
    });
    // Gộp đơn nhận qua realtime (store) mà API chưa trả về.
    applications
      .filter((app) => app.status === "pending")
      .forEach((app) => {
        const list = byGroup[app.groupId] || [];
        if (!list.some((item) => item.id === app.id)) byGroup[app.groupId] = [mapPendingRequest(app), ...list];
      });
    return { pendingByGroup: byGroup, invitations: allInvitations };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaderGroups, pendingDataKey, applications]);

  // Có đơn mới hoặc đơn đổi trạng thái: làm mới đơn chờ của nhóm (thông báo do useInvitationSync hiển thị).
  useRealtimeEvent("PendingUpdated", (payload) => {
    if (payload.groupId) queryClient.invalidateQueries({ queryKey: groupKeys.pendingRequests(payload.groupId) });
  });

  // Mở tab đơn ứng tuyển thì vào phòng realtime của các nhóm mình làm trưởng.
  useEffect(() => {
    if (activeTab !== "applications" || !isConnected) return undefined;
    leaderGroups.forEach((group) => realtimeClient.joinGroup(group.id));
    return () => leaderGroups.forEach((group) => realtimeClient.leaveGroup(group.id));
  }, [activeTab, leaderGroups, isConnected]);

  const groupsById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);

  const pendingTotal = useMemo(
    () => Object.values(pendingByGroup).reduce((sum, list) => sum + (Array.isArray(list) ? list.length : 0), 0),
    [pendingByGroup],
  );

  const heroStats = useMemo(
    () => [
      { label: "Nhóm đang hoạt động", value: groups.filter((g) => g.status !== "closed").length },
      { label: "Đơn chờ duyệt", value: pendingTotal },
    ],
    [groups, pendingTotal],
  );

  /** Tải lại nhóm của mình cùng tiến độ, đơn chờ (vd. sau khi tạo nhóm). */
  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: groupKeys.lists() }),
      ...baseGroups.map((g) => queryClient.invalidateQueries({ queryKey: groupKeys.all(g.id) })),
    ]);

  // Bỏ một mục khỏi danh sách chờ trong bộ đệm (sau khi duyệt/từ chối), không cần tải lại.
  const dropPending = (groupId, requestId) =>
    queryClient.setQueryData(groupKeys.pendingRequests(groupId), (prev) => (prev || []).filter((item) => item.id !== requestId));

  const handleViewGroup = (groupId) => navigate(`/my-group/${groupId}`);

  const handleLeaveGroup = async (groupId) => {
    const group = groups.find((g) => g.id === groupId);
    const isActiveGroup = group && group.status === "active";

    const ok = await confirm({
      title: "Rời Nhóm",
      content: isActiveGroup ? "Nhóm đang hoạt động. Bạn sẽ bị loại khỏi toàn bộ tiến trình." : "Bạn có chắc chắn muốn rời nhóm?",
      okText: "Rời khỏi",
      cancelText: "Hủy",
      danger: true,
    });
    if (!ok) return;

    // Nhóm đang hoạt động thì không được rời.
    if (isActiveGroup) {
      notify.info("Không thể rời khi nhóm đang hoạt động", "Vui lòng liên hệ mentor hoặc đợi nhóm đổi trạng thái.", { duration: 5000 });
      return;
    }

    try {
      await groupApi.leave(groupId);
      notify.success("Đã rời nhóm thành công");
      queryClient.removeQueries({ queryKey: groupKeys.all(groupId) });
      await queryClient.invalidateQueries({ queryKey: groupKeys.lists() });
    } catch (error) {
      // 409: trưởng nhóm phải chuyển quyền trước khi rời nhóm.
      if (error?.status === 409) {
        notify.info(
          "Không thể rời nhóm khi là leader",
          "Bạn phải chuyển quyền leader cho thành viên khác trước khi rời nhóm. Vui lòng chỉ định leader mới trước.",
          { duration: 6000 },
        );
      } else {
        notify.info("Lỗi", getErrorMessage(error) || "Rời nhóm thất bại", { duration: 4000 });
      }
    }
  };

  const respondApplication = async (groupId, request, accept) => {
    try {
      const payload = { type: request.type || "application", postId: request.postId || "" };
      if (accept) await groupApi.acceptJoinRequest(groupId, request.id, payload);
      else await groupApi.rejectJoinRequest(groupId, request.id, payload);
      removeApplication(request.id);
      dropPending(groupId, request.id);
      if (accept) {
        notify.success(`Đã nhận ${request.name} vào nhóm`);
        // Nhóm có thêm thành viên.
        queryClient.invalidateQueries({ queryKey: groupKeys.members(groupId) });
        queryClient.invalidateQueries({ queryKey: groupKeys.lists() });
      } else {
        notify.info("Đã từ chối đơn ứng tuyển");
      }
    } catch {
      notify.error(accept ? "Chấp nhận thất bại" : "Từ chối thất bại");
    }
  };

  // Chấp nhận / từ chối lời mời mentor (type: mentor_invitation).
  const respondInvitation = async (invitation, accept) => {
    if (!invitation?.groupId || !invitation?.id) return;
    const busyId = accept ? acceptingInvitationId : rejectingInvitationId;
    if (busyId === invitation.id) return; // Chặn bấm hai lần.
    const setBusy = accept ? setAcceptingInvitationId : setRejectingInvitationId;
    try {
      setBusy(invitation.id);
      if (accept) await groupApi.acceptJoinRequest(invitation.groupId, invitation.id, { type: "mentor_invitation" });
      else await groupApi.rejectJoinRequest(invitation.groupId, invitation.id, { type: "mentor_invitation" });
      dropPending(invitation.groupId, invitation.id);
      if (accept) {
        notify.success("Đã chấp nhận lời mời.");
        queryClient.invalidateQueries({ queryKey: groupKeys.detail(invitation.groupId) });
      } else {
        notify.info("Từ chối");
      }
    } catch {
      notify.info(accept ? "Chấp nhận thất bại" : "Từ chối thất bại");
    } finally {
      setBusy(null);
    }
  };

  const activeApplications = Object.entries(pendingByGroup).filter(([, list]) => Array.isArray(list) && list.length > 0);

  return {
    // state
    groups,
    loading: groupsQuery.isLoading,
    heroStats,
    activeTab,
    setActiveTab,
    pendingByGroup,
    pendingLoading,
    pendingTotal,
    groupsById,
    activeApplications,
    invitations,
    invitationsLoading: pendingLoading,

    // handlers
    reload,
    handleViewGroup,
    handleLeaveGroup,
    handleApprove: (groupId, request) => respondApplication(groupId, request, true),
    handleReject: (groupId, request) => respondApplication(groupId, request, false),
    handleAcceptInvitation: (invitation) => respondInvitation(invitation, true),
    handleDeclineInvitation: (invitation) => respondInvitation(invitation, false),
    acceptingInvitationId,
    rejectingInvitationId,
  };
};
