import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { topicKeys, topicQueries } from "@/features/topics/api/topicQueries";
import { mentorKeys, mentorQueries } from "@/features/mentors/api/mentorQueries";
import { semesterQueries } from "@/features/semesters/api/semesterQueries";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";
import { useFormState } from "@/shared/hooks/useFormState";

export const REASON_MAX = 500;

const TITLES = {
  place: "Xếp sinh viên vào nhóm",
  transfer: "Chuyển sinh viên sang nhóm khác",
  remove: "Loại thành viên khỏi nhóm",
  leader: "Đổi trưởng nhóm",
  dissolve: "Giải tán nhóm",
  merge: "Gộp nhóm",
  topic: "Gán hoặc đổi đề tài",
  releaseTopic: "Nhả đề tài",
  mentors: "Cập nhật mentor",
  activate: "Kích hoạt nhóm đặc biệt",
  close: "Đóng nhóm thay mentor",
  remind: "Nhắc mentor phản hồi",
  revoke: "Thu hồi lời mời mentor",
};

// Cảnh báo hiện trong hộp thoại với các thao tác khó hoàn tác.
const WARNINGS = {
  close: "Nhóm chuyển sang trạng thái đóng. Thành viên, đề tài và mentor vẫn được lưu.",
  releaseTopic: "Đề tài sẽ mở lại để nhóm khác có thể chọn.",
  dissolve: "Nhóm bị đóng, mọi thành viên trở thành sinh viên chưa có nhóm, đề tài được nhả về trạng thái mở, lời mời và đơn đang chờ bị hủy. Không hoàn tác được.",
  merge: "Thành viên, backlog, công việc và cột mốc chuyển sang nhóm giữ lại; nhóm này bị đóng. Nếu cả hai nhóm đều có đề tài thì đề tài của nhóm này được nhả. Không hoàn tác được.",
};

const TOASTS = {
  place: "Đã xếp sinh viên vào nhóm.",
  transfer: "Đã chuyển sinh viên sang nhóm mới.",
  remove: "Đã loại thành viên khỏi nhóm.",
  leader: "Đã đổi trưởng nhóm.",
  dissolve: "Đã giải tán nhóm.",
  merge: "Đã gộp nhóm.",
  topic: "Đã cập nhật đề tài.",
  releaseTopic: "Đã nhả đề tài.",
  mentors: "Đã cập nhật mentor.",
  activate: "Đã kích hoạt nhóm.",
  close: "Đã đóng nhóm.",
  remind: "Đã gửi nhắc nhở.",
  revoke: "Đã thu hồi lời mời.",
};

const NEEDS_GROUP = ["place", "transfer", "merge"];

const isMergeTarget = (group, source) => !["closed", "pending_close"].includes(group.status)
  && group.currentMembers + source.currentMembers <= group.maxMembers
  && (!source.major?.majorName || !group.major?.majorName || group.major.majorName === source.major.majorName);

const isOpenGroup = (group) => group.status !== "closed" && group.currentMembers < group.maxMembers;

/**
 * Điều phối thành viên nhóm (moderator): xếp sinh viên lẻ vào nhóm, chuyển nhóm, loại thành viên.
 * Mọi thao tác bắt buộc nhập lý do; backend kiểm tra cùng ngành, cùng kỳ, sĩ số và ghi nhật ký.
 *
 * start(type, { user, groupId, semesterId, groupName }): mở hộp thoại.
 *   place: user = sinh viên lẻ (userId, majorName), semesterId = học kỳ đang xem.
 *   transfer / remove / leader: groupId = nhóm hiện tại, user = thành viên (userId, displayName).
 *   dissolve / merge: groupId và groupName của nhóm bị giải tán hoặc bị gộp; merge chọn nhóm giữ lại trong hộp thoại.
 */
// Giai đoạn gợi ý nhóm (3) và gợi ý đề tài (5) của SemesterPhase là lúc moderator dự kiến can thiệp.
const SUGGESTING_PHASES = [3, 5, "TeamSuggesting", "TopicSuggesting"];

export const useGroupIntervention = () => {
  const queryClient = useQueryClient();
  const [request, setRequest] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const groupsQuery = useQuery({ ...groupQueries.list(), enabled: NEEDS_GROUP.includes(request?.type) });
  const topicsQuery = useQuery({
    ...topicQueries.list({ semesterId: request?.semesterId, status: "open" }),
    enabled: request?.type === "topic",
  });
  // M3.2 (đã chốt): moderator can thiệp được mọi lúc, nhưng nhắc khi ngoài hai giai đoạn gợi ý.
  const semesterQuery = useQuery({
    ...(request?.semesterId ? semesterQueries.detail(request.semesterId) : semesterQueries.active()),
    enabled: Boolean(request),
  });
  const phase = semesterQuery.data?.phase;
  const mentorsQuery = useQuery({
    ...mentorQueries.directory({ semesterId: request?.semesterId }),
    enabled: request?.type === "mentors",
  });
  const form = useFormState({
    initialValues: { targetGroupId: "", topicId: "", primaryMentorId: "", mentorIds: [], reason: "" },
    rules: {
      targetGroupId: [{ validator: (value) => (NEEDS_GROUP.includes(request?.type) && !value ? "Vui lòng chọn nhóm." : undefined) }],
      topicId: [{ validator: (value) => request?.type === "topic" && !value ? "Vui lòng chọn đề tài." : undefined }],
      primaryMentorId: [{ validator: (value) => request?.type === "mentors" && !value ? "Vui lòng chọn mentor chính." : undefined }],
      reason: [
        { required: true, whitespace: true, message: "Vui lòng nhập lý do can thiệp." },
        { max: REASON_MAX, message: `Lý do tối đa ${REASON_MAX} ký tự.` },
      ],
    },
  });

  const targetGroups = useMemo(() => {
    if (!request || !NEEDS_GROUP.includes(request.type)) return [];
    const groups = groupsQuery.data ?? [];
    const source = groups.find((group) => String(group.id) === String(request.groupId));
    if (request.type === "merge") {
      return source ? groups.filter((group) => group.id !== source.id
        && group.semester?.semesterId === source.semester?.semesterId && isMergeTarget(group, source)) : [];
    }
    const semesterId = request.semesterId ?? source?.semester?.semesterId;
    const majorName = request.type === "place" ? request.user.majorName : source?.major?.majorName;
    return groups.filter((group) => isOpenGroup(group)
      && String(group.id) !== String(request.groupId)
      && (!semesterId || group.semester?.semesterId === semesterId)
      && (!majorName || !group.major?.majorName || group.major.majorName === majorName));
  }, [request, groupsQuery.data]);

  const start = (type, context) => {
    form.resetFields({ targetGroupId: "", topicId: "", reason: "", primaryMentorId: context.primaryMentorId ?? "", mentorIds: context.mentorIds ?? [] });
    setRequest({ type, ...context });
  };
  const close = () => setRequest(null);

  const send = ({ targetGroupId, topicId, primaryMentorId, mentorIds, reason }) => {
    const { type, user, groupId } = request;
    if (type === "topic") return groupApi.assignTopic(groupId, { topicId, reason });
    if (type === "releaseTopic") return groupApi.releaseTopic(groupId, { reason });
    if (type === "mentors") return groupApi.setMentors(groupId, { mentorIds: [primaryMentorId, ...mentorIds.filter((id) => id !== primaryMentorId)], reason });
    if (type === "activate") return groupApi.activateAsModerator(groupId, { reason });
    if (type === "close") return groupApi.closeAsModerator(groupId, { reason });
    if (type === "remind" || type === "revoke") return groupApi.handleMentorInvitation(groupId, request.invitationId, type, { reason });
    if (type === "place") return groupApi.placeStudent(targetGroupId, { userId: user.userId, reason });
    if (type === "transfer") return groupApi.transferMember(groupId, user.userId, { targetGroupId, reason });
    if (type === "leader") return groupApi.changeLeaderAsModerator(groupId, { newLeaderUserId: user.userId, reason });
    if (type === "dissolve") return groupApi.dissolve(groupId, { reason });
    if (type === "merge") return groupApi.merge(groupId, { keepGroupId: targetGroupId, reason });
    return groupApi.removeMemberAsModerator(groupId, user.userId, { reason });
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      await send(await form.validateFields());
      notify.success(TOASTS[request.type]);
      // Nhóm, danh sách thành viên và danh sách sinh viên chưa có nhóm đều đã đổi.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: groupKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: ["group"] }),
        queryClient.invalidateQueries({ queryKey: topicKeys.all() }),
        queryClient.invalidateQueries({ queryKey: mentorKeys.all() }),
      ]);
      close();
    } catch (error) {
      notifyError(error, "Không thực hiện được thao tác.");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    request,
    title: request ? TITLES[request.type] : "",
    subject: request ? (request.user ? `Thành viên: ${request.user.displayName}` : `Nhóm: ${request.groupName}${request.mentorName ? ` · ${request.mentorName}` : ""}`) : "",
    warning: request ? WARNINGS[request.type] : undefined,
    phaseNote: request && phase !== undefined && !SUGGESTING_PHASES.includes(phase)
      ? "Học kỳ đang ngoài giai đoạn gợi ý nhóm và gợi ý đề tài. Thao tác vẫn thực hiện được; hãy chắc chắn sinh viên và mentor liên quan đã được trao đổi trước."
      : undefined,
    form,
    targetGroups,
    topics: (topicsQuery.data ?? []).filter((topic) => !topic.majorId || topic.majorId === request?.majorId),
    mentors: mentorsQuery.data?.items ?? mentorsQuery.data?.mentors ?? [],
    optionsLoading: topicsQuery.isLoading || mentorsQuery.isLoading,
    optionsError: topicsQuery.error || mentorsQuery.error,
    groupsLoading: groupsQuery.isLoading,
    submitting,
    start,
    close,
    submit,
  };
};
