import { useEffect, useMemo, useRef, useState } from "react";
import { notify, confirm } from "@/shared/feedback/feedbackStore";

import { normalizeGroup, mapPendingRequest } from "@/features/groups/utils/groupUtils";
import { groupApi } from "@/features/groups/api/groupApi";
import { projectReportApi } from "@/features/workspace/api/projectReportApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { toList } from "@/shared/utils/collection";
import { useInvitationStore } from "@/features/invitations/store/invitationStore";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { useRealtimeEvent, useRealtimeStatus } from "@/shared/realtime/useRealtime";

export const useMyGroups = (navigate) => {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("groups");

  const [pendingByGroup, setPendingByGroup] = useState({});
  const [pendingLoading, setPendingLoading] = useState(false);
  const [invitations, setInvitations] = useState([]);
  const [invitationsLoading, setInvitationsLoading] = useState(false);
  const [acceptingInvitationId, setAcceptingInvitationId] = useState(null);
  const [rejectingInvitationId, setRejectingInvitationId] = useState(null);

  const applications = useInvitationStore((state) => state.applications);
  const removeApplication = useInvitationStore((state) => state.removeApplication);
  const isConnected = useRealtimeStatus();

  // Có đơn mới hoặc đơn đổi trạng thái: tải lại danh sách chờ của nhóm (thông báo do useInvitationSync hiển thị).
  useRealtimeEvent("PendingUpdated", (payload) => {
    if (payload.groupId) refreshPendingForGroup(payload.groupId);
  });

  useEffect(() => {
    if (activeTab === "applications" && isConnected) {
      const leaderGroups = groups.filter((g) => g.isLeader);

      // Join all leader groups
      leaderGroups.forEach((group) => {
        realtimeClient.joinGroup(group.id);
      });

      // Cleanup: leave all groups when switching tab or unmounting
      return () => {
        leaderGroups.forEach((group) => {
          realtimeClient.leaveGroup(group.id);
        });
      };
    }
  }, [activeTab, groups, isConnected]);

  // Gộp đơn nhận qua realtime (store) vào danh sách chờ theo id, không ghi đè các đơn đã tải từ API.
  useEffect(() => {
    if (applications.length === 0) return;
    setPendingByGroup((prev) => {
      const next = { ...prev };
      applications
        .filter((app) => app.status === "pending")
        .forEach((app) => {
          const list = next[app.groupId] || [];
          if (!list.some((item) => item.id === app.id)) next[app.groupId] = [mapPendingRequest(app), ...list];
        });
      return next;
    });
  }, [applications]);

  const hasFetchedGroupsRef = useRef(false);

  const groupsById = useMemo(() => {
    const map = new Map();
    groups.forEach((g) => map.set(g.id, g));
    return map;
  }, [groups]);

  const pendingTotal = useMemo(
    () =>
      Object.values(pendingByGroup).reduce(
        (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
        0
      ),
    [pendingByGroup]
  );

  const heroStats = useMemo(
    () => [
      {
        label: "Nhóm đang hoạt động",
        value: groups.filter((g) => g.status !== "closed").length,
      },
      {
        label: "Đơn chờ duyệt",
        value: pendingTotal,
      },
    ],
    [groups, pendingTotal]
  );

  const handleViewGroup = (groupId) => navigate(`/my-group/${groupId}`);

  const handleLeaveGroup = async (groupId) => {
    const group = groups.find((g) => g.id === groupId);
    const isActiveGroup = group && group.status === "active";

    const ok = await confirm({
      title: "Rời Nhóm",
      content: isActiveGroup
        ? "Nhóm đang hoạt động. Bạn sẽ bị loại khỏi toàn bộ tiến trình."
        : "Bạn có chắc chắn muốn rời nhóm?",
      okText: "Rời khỏi",
      cancelText: "Hủy",
      danger: true,
    });
    if (!ok) return;

    // Nhóm đang hoạt động thì không được rời.
    if (isActiveGroup) {
      notify.info(
        "Không thể rời khi nhóm đang hoạt động",
        "Vui lòng liên hệ mentor hoặc đợi nhóm đổi trạng thái.",
        { duration: 5000 },
      );
      return;
    }

    try {
      await groupApi.leave(groupId);
      notify.success("Đã rời nhóm thành công");
      await fetchMyGroups();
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

  const handleApprove = async (groupId, request) => {
    try {
      const payload = {
        type: request.type || "application",
        postId: request.postId || "",
      };
      await groupApi.acceptJoinRequest(groupId, request.id, payload);
      removeApplication(request.id);
      setPendingByGroup((prev) => {
        const clone = { ...prev };
        clone[groupId] = (clone[groupId] || []).filter(
          (item) => item.id !== request.id
        );
        return clone;
      });
      notify.success(`Đã nhận ${request.name} vào nhóm`);
    } catch {
          notify.error("Chấp nhận thất bại");
    }
  };

  const handleReject = async (groupId, request) => {
    try {
      const payload = {
        type: request.type || "application",
        postId: request.postId || "",
      };
      await groupApi.rejectJoinRequest(groupId, request.id, payload);
      removeApplication(request.id);
      setPendingByGroup((prev) => {
        const clone = { ...prev };
        clone[groupId] = (clone[groupId] || []).filter(
          (item) => item.id !== request.id
        );
        return clone;
      });
      notify.info("Đã từ chối đơn ứng tuyển");
    } catch {
      notify.error("Từ chối thất bại");
    }
  };

  // Accept / reject mentor invitations (type: mentor_invitation)
  const handleAcceptInvitation = async (invitation) => {
    if (!invitation?.groupId || !invitation?.id) return;
    if (acceptingInvitationId === invitation.id) return; // Prevent double click
    
    try {
      setAcceptingInvitationId(invitation.id);
      await groupApi.acceptJoinRequest(invitation.groupId, invitation.id, {
        type: "mentor_invitation",
      });
      setInvitations((prev) =>
        prev.filter((item) => item.id !== invitation.id)
      );
      notify.success("Chấp Nhận");
    } catch {
      notify.info("Chấp nhận thất bại");
    } finally {
      setAcceptingInvitationId(null);
    }
  };

  const handleDeclineInvitation = async (invitation) => {
    if (!invitation?.groupId || !invitation?.id) return;
    if (rejectingInvitationId === invitation.id) return; // Prevent double click
    
    try {
      setRejectingInvitationId(invitation.id);
      await groupApi.rejectJoinRequest(invitation.groupId, invitation.id, {
        type: "mentor_invitation",
      });
      setInvitations((prev) =>
        prev.filter((item) => item.id !== invitation.id)
      );
      notify.info("Từ chối");
    } catch {
      notify.info("Từ chối thất bại");
    } finally {
      setRejectingInvitationId(null);
    }
  };

  const loadPendingApplications = async (dataset) => {
    const leaderGroups = dataset.filter((g) => g.isLeader);
    setPendingLoading(true);
    setInvitationsLoading(true);
    try {
      const entries = await Promise.all(
        leaderGroups.map(async (group) => {
          try {
            const res = await groupApi.listPendingRequests(group.id);
            const payload = res?.data;
            const list = toList(payload);
            return [group.id, list];
          } catch {
            return [group.id, []];
          }
        })
      );

      // Separate applications and invitations
      const applicationsByGroup = {};
      let allInvitations = [];

      entries.forEach(([groupId, list]) => {
        const applications = list.filter(
          (item) => item.type === "application" || !item.type
        );
        const invitations = list
          .filter(
            (item) =>
              item.type === "invitation" || item.type === "mentor_invitation"
          )
          .map((inv) => ({
            ...inv,
            groupId,
          }));

        // Group applications by groupId
        if (applications.length > 0) {
          applicationsByGroup[groupId] = applications.map(mapPendingRequest);
        }

        // Collect all invitations (keep original structure + groupId)
        allInvitations = allInvitations.concat(invitations);
      });

      setPendingByGroup(applicationsByGroup);
      setInvitations(allInvitations);
    } catch {
      setPendingByGroup({});
      setInvitations([]);
    } finally {
      setPendingLoading(false);
      setInvitationsLoading(false);
    }
  };

  // Refresh pending applications for a specific group
  const refreshPendingForGroup = async (groupId) => {
    try {
      const res = await groupApi.listPendingRequests(groupId);
      const list = Array.isArray(res?.data) ? res.data : [];

      const applications = list.filter(
        (item) => item.type === "application" || !item.type
      );

      setPendingByGroup((prev) => ({
        ...prev,
        [groupId]: applications.map(mapPendingRequest),
      }));
    } catch (error) {
      console.error("Failed to refresh pending for group:", groupId, error);
    }
  };

  const fetchMyGroups = async () => {
    try {
      setLoading(true);
      const res = await groupApi.listMine();
      const arr = Array.isArray(res?.data) ? res.data : [];
      const normalized = arr.map((g, idx) => normalizeGroup(g, idx));

      // Load completion percent from tracking reports API for each group
      const groupsWithProgress = await Promise.all(
        normalized.map(async (group) => {
          try {
            const reportRes = await projectReportApi.getProject(group.id);
            const completionPercent =
              reportRes?.data?.project?.completionPercent ?? 0;
            return {
              ...group,
              progress: completionPercent,
            };
          } catch {
            return group; // Return group with original progress if report fetch fails
          }
        })
      );

      setGroups(groupsWithProgress);
      await loadPendingApplications(groupsWithProgress);
    } catch {
      setGroups([]);
      setPendingByGroup({});
      setInvitations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasFetchedGroupsRef.current) return;
    hasFetchedGroupsRef.current = true;
    fetchMyGroups();
  }, []);

  const activeApplications = Object.entries(pendingByGroup).filter(
    ([, list]) => Array.isArray(list) && list.length > 0
  );

  return {
    // state
    groups,
    loading,
    heroStats,
    activeTab,
    setActiveTab,
    pendingByGroup,
    pendingLoading,
    pendingTotal,
    groupsById,
    activeApplications,
    invitations,
    invitationsLoading,

    // handlers
    /** Tải lại danh sách nhóm (vd. sau khi tạo nhóm). */
    reload: fetchMyGroups,
    handleViewGroup,
    handleLeaveGroup,
    handleApprove,
    handleReject,

    handleAcceptInvitation,
    handleDeclineInvitation,
    acceptingInvitationId,
    rejectingInvitationId,
  };
};

