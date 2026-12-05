import { useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { formatSemester, normalizeMemberDetailList, normalizeSkills } from "@/features/groups/utils/groupUtils";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import logger from "@/shared/utils/logger";

// Chuyển dữ liệu nhóm từ API sang dạng giao diện dùng. canEdit và progress được ghép sau (lấy từ query khác).
const toGroupView = (d, groupId) => {
  const semesterInfo = d.semester || {};
  const rawStartDate = semesterInfo.startDate || d.startDate;
  const rawEndDate = semesterInfo.endDate || d.endDate;
  return {
    id: d.id || groupId,
    title: d.name || "",
    field: d.field || d.major?.name || d.major?.majorName || (typeof d.major === "string" ? d.major : "") || "",
    description: d.description || "",
    start: rawStartDate ? rawStartDate.slice(0, 10) : "",
    end: rawEndDate ? rawEndDate.slice(0, 10) : "",
    semester: formatSemester(semesterInfo),
    semesterId: semesterInfo.semesterId || d.semesterId || "",
    mentor: Array.isArray(d.mentors) && d.mentors.length > 0 ? d.mentors[0] : null,
    mentors: Array.isArray(d.mentors) ? d.mentors : [],
    status: d.status || "",
    statusText: d.status || "",
    maxMembers: Number(d.maxMembers || d.capacity || 5),
    majorId: d.majorId || d.major?.id || d.major?.majorId || d.majorID || "",
    topicId: d.topicId || d.topic?.topicId || d.topic?.id || "",
    topicName: d.topicName || d.topic?.title || d.topic?.name || "",
    skills: normalizeSkills(d.skills),
    role: (d.role || "").toLowerCase(),
  };
};

/**
 * Dữ liệu một nhóm: thông tin nhóm, thành viên, % hoàn thành. Ba query chạy song song và được lưu đệm theo groupId,
 * nên trang chi tiết nhóm và workspace dùng chung, chuyển qua lại không gọi lại API.
 * fetchGroupDetail({ force: true }) tải lại mọi dữ liệu của nhóm (giữ tên cũ cho các nơi đang gọi).
 */
export const useGroupDetail = ({ groupId, userInfo }) => {
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    ...groupQueries.detail(groupId),
    select: (d) => toGroupView(d, groupId),
  });
  const membersQuery = useQuery(groupQueries.members(groupId));
  const progressQuery = useQuery({
    ...groupQueries.project(groupId),
    select: (report) => report?.project?.completionPercent ?? 0,
    // Tiến độ đổi khi kéo task ở workspace: mỗi lần mở trang hiện số đã lưu rồi tải lại nền (1 request).
    staleTime: 0,
  });

  const groupMembers = useMemo(
    () => normalizeMemberDetailList(membersQuery.data || [], userInfo || {}),
    [membersQuery.data, userInfo],
  );

  const currentEmail = (userInfo?.email || "").toLowerCase();
  const group = useMemo(() => {
    const view = detailQuery.data;
    if (!view) return null;
    const leaderFromMembers = groupMembers.some(
      (m) => (m.email || "").toLowerCase() === currentEmail && (m.role || "").toLowerCase() === "leader",
    );
    return { ...view, progress: progressQuery.data ?? 0, canEdit: view.role === "leader" || leaderFromMembers };
  }, [detailQuery.data, groupMembers, currentEmail, progressQuery.data]);

  // Sửa nhóm tại chỗ sau khi lưu/kích hoạt: ghi vào bộ đệm thô của API theo các trường giao diện đã đổi.
  const setGroup = useCallback(
    (updater) => {
      if (!group) return;
      const next = typeof updater === "function" ? updater(group) : updater;
      if (!next) return;
      queryClient.setQueryData(groupKeys.detail(groupId), (raw) =>
        raw
          ? {
              ...raw,
              name: next.title ?? raw.name,
              description: next.description ?? raw.description,
              status: next.status ?? raw.status,
              maxMembers: next.maxMembers ?? raw.maxMembers,
              majorId: next.majorId ?? raw.majorId,
              topicId: next.topicId ?? raw.topicId,
              skills: next.skills ?? raw.skills,
            }
          : raw,
      );
      // Tên ngành/đề tài... do máy chủ tính: tải lại nền để khớp.
      queryClient.invalidateQueries({ queryKey: groupKeys.detail(groupId) });
    },
    [group, groupId, queryClient],
  );

  const fetchGroupDetail = useCallback(
    () => (groupId ? queryClient.invalidateQueries({ queryKey: groupKeys.all(groupId) }) : Promise.resolve()),
    [groupId, queryClient],
  );

  const fetchCompletionPercent = useCallback(
    () => (groupId ? queryClient.invalidateQueries({ queryKey: groupKeys.project(groupId) }) : Promise.resolve()),
    [groupId, queryClient],
  );

  const handleKickMember = useCallback(
    async (memberId, memberName) => {
      if (!groupId || !memberId) return false;
      const ok = await confirm({
        title: "Bạn có chắc chắn muốn xóa thành viên này khỏi nhóm?",
        content: `Are you sure you want to remove ${memberName} from the group?`,
        okText: "Xóa",
        cancelText: "Hủy",
        danger: true,
      });
      if (!ok) return false;
      try {
        await groupApi.removeMember(groupId, memberId);
        notify.success("Thành công", "Đã xóa thành viên thành công");
        await queryClient.invalidateQueries({ queryKey: groupKeys.members(groupId) });
        return true;
      } catch (error) {
        notify.info("Lỗi", getErrorMessage(error) || "Xóa thành viên thất bại");
        return false;
      }
    },
    [groupId, queryClient],
  );

  const handleTransferLeader = useCallback(
    async (member) => {
      if (!groupId || !member) return;
      const memberId = member.id || member.userId || member.userID || member.memberId || member.accountId;
      const memberName = member.name || member.displayName || member.email;
      const ok = await confirm({
        title: "Đổi Leader",
        content: `Bạn có chắc chắn muốn chuyển quyền leader cho ${memberName}?`,
        okText: "Xác nhận",
        cancelText: "Hủy",
      });
      if (!ok) return;
      try {
        await groupApi.transferLeader(groupId, memberId);
        notify.success("Đã chuyển quyền leader", `${memberName} giờ là leader`);
        await fetchGroupDetail().catch((fetchError) => logger.error("Failed to refresh group details:", fetchError));
      } catch (error) {
        notify.info("Chuyển quyền leader thất bại", getErrorMessage(error) || "Vui lòng thử lại.");
      }
    },
    [groupId, fetchGroupDetail],
  );

  return {
    group,
    setGroup,
    groupMembers,
    // Lần đầu tải (chưa có dữ liệu đệm). Tải lại nền không bật cờ này để trang không nháy khung chờ.
    loading: detailQuery.isLoading,
    fetchCompletionPercent,
    handleKickMember,
    handleTransferLeader,
    fetchGroupDetail,
  };
};
