import { useCallback, useEffect, useRef, useState } from "react";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import {
  formatSemester,
  normalizeMemberDetailList,
  normalizeSkills,
} from "@/features/groups/utils/groupUtils";
import { skillApi } from "@/features/catalog/api/skillApi";
import { groupApi } from "@/features/groups/api/groupApi";
import { boardApi } from "@/features/workspace/api/boardApi";
import { projectReportApi } from "@/features/workspace/api/projectReportApi";
import { getErrorMessage } from "@/shared/api/apiError";
import { toList } from "@/shared/utils/collection";
import logger from "@/shared/utils/logger";


export const useGroupDetail = ({ groupId, userInfo }) => {
  const [group, setGroup] = useState(null);
  const [groupMembers, setGroupMembers] = useState([]);
  const [groupSkillsWithRole, setGroupSkillsWithRole] = useState([]);
  const [groupFiles, setGroupFiles] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadedGroupIdRef = useRef(null);

  const fetchCompletionPercent = useCallback(async () => {
    if (!groupId) return;
    try {
      const res = await projectReportApi.getProject(groupId);
      const completionPercent = res?.data?.project?.completionPercent ?? 0;
      setGroup((prev) =>
        prev ? { ...prev, progress: completionPercent } : prev
      );
    } catch {
      notify.info("Lỗi", "Tải tiến độ thất bại");
    }
  }, [groupId]);

  const fetchGroupDetail = useCallback(async (options = {}) => {
    if (!groupId) return;
    const shouldSkip = loadedGroupIdRef.current === groupId && !options.force;
    if (shouldSkip) return;

    loadedGroupIdRef.current = groupId;

    try {
      setLoading(true);

      const [detailRes, membersRes, reportRes] = await Promise.allSettled([
        groupApi.getById(groupId),
        groupApi.listMembers(groupId),
        projectReportApi.getProject(groupId),
      ]);

      const d = detailRes.status === "fulfilled" ? detailRes.value.data : {};

      const semesterInfo = d.semester || {};
      const rawStartDate = semesterInfo.startDate || d.startDate;
      const rawEndDate = semesterInfo.endDate || d.endDate;
      const semesterLabel = formatSemester(semesterInfo);

      const members =
        membersRes.status === "fulfilled" &&
        Array.isArray(membersRes.value?.data)
          ? membersRes.value.data
          : [];

      const normalizedMembers = normalizeMemberDetailList(
        members,
        userInfo || {}
      );

      const currentEmail = (userInfo?.email || "").toLowerCase();
      const detailRole = (d.role || "").toLowerCase();
      const leaderFromMembers = normalizedMembers.some(
        (member) =>
          (member.email || "").toLowerCase() === currentEmail &&
          (member.role || "").toLowerCase() === "leader"
      );

      const completionPercent =
        reportRes.status === "fulfilled"
          ? reportRes.value?.data?.project?.completionPercent ?? 0
          : 0;

      setGroup({
        id: d.id || groupId,
        title: d.name || "",
        field:
          d.field ||
          d.major?.name ||
          d.major?.majorName ||
          (typeof d.major === "string" ? d.major : "") ||
          "",
        description: d.description || "",
        start: rawStartDate ? rawStartDate.slice(0, 10) : "",
        end: rawEndDate ? rawEndDate.slice(0, 10) : "",
        semester: semesterLabel,
        progress: completionPercent,
        mentor: Array.isArray(d.mentors) && d.mentors.length > 0 
          ? d.mentors[0] 
          : null,
        mentors: Array.isArray(d.mentors) ? d.mentors : [],
        status: d.status || "",
        statusText: d.status || "",
        maxMembers: Number(d.maxMembers || d.capacity || 5),
        majorId:
          d.majorId || d.major?.id || d.major?.majorId || d.majorID || "",
        topicId: d.topicId || d.topic?.topicId || d.topic?.id || "",
        topicName: d.topicName || d.topic?.title || d.topic?.name || "",
        skills: normalizeSkills(d.skills),
        canEdit: detailRole === "leader" || leaderFromMembers,
      });

      setGroupMembers(normalizedMembers);

      const groupSkillTokens = normalizeSkills(d.skills);
      if (groupSkillTokens.length > 0) {
        try {
          const skillsResponse = await skillApi.list({});
          const allSkills = Array.isArray(skillsResponse?.data)
            ? skillsResponse.data
            : [];
          const matchedSkills = allSkills.filter((s) =>
            groupSkillTokens.includes(s.token)
          );
          setGroupSkillsWithRole(matchedSkills);
        } catch {
          setGroupSkillsWithRole([]);
        }
      } else {
        setGroupSkillsWithRole([]);
      }
    } catch {
      notify.info("Lỗi", "Tải dữ liệu nhóm thất bại");
    } finally {
      setLoading(false);
    }
  }, [groupId, userInfo]);

  useEffect(() => {
    fetchGroupDetail();
  }, [fetchGroupDetail]);

  const loadGroupFiles = useCallback(async () => {
    if (!groupId) return;
    try {
      const res = await boardApi.listFiles(groupId);
      setGroupFiles(toList(res.data));
    } catch {
      notify.info("Lỗi", "Tải tệp nhóm thất bại");
      setGroupFiles([]);
    }
  }, [groupId]);

  const handleKickMember = useCallback(
    async (memberId, memberName) => {
      if (!groupId || !memberId) return;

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
        const membersRes = await groupApi.listMembers(groupId);
        setGroupMembers(normalizeMemberDetailList(Array.isArray(membersRes?.data) ? membersRes.data : [], userInfo || {}));
        return true;
      } catch (error) {
        notify.info("Lỗi", getErrorMessage(error) || "Xóa thành viên thất bại");
        return false;
      }
    },
    [groupId, userInfo]
  );


  const handleTransferLeader = useCallback(
    async (member) => {
      if (!groupId || !member) return;

      const memberId = member.id || member.userId || member.userID || member.memberId || member.accountId;
      const memberName = member.name || member.displayName || member.email;

      const ok = await confirm({
        title: "Đổi Leader",
        content: `${"Bạn có chắc chắn muốn chuyển quyền leader cho"} ${memberName}?`,
        okText: "Xác nhận",
        cancelText: "Hủy",
      });
      if (!ok) return;
      try {
        await groupApi.transferLeader(groupId, memberId);
        notify.success("Đã chuyển quyền leader", `${memberName} ${"giờ là leader"}`);
        try {
          await fetchGroupDetail({ force: true });
        } catch (fetchError) {
          logger.error("Failed to refresh group details:", fetchError);
        }
      } catch (error) {
        notify.info(
          "Chuyển quyền leader thất bại",
          getErrorMessage(error) || "Vui lòng thử lại.",
        );
      }
    },
    [groupId, fetchGroupDetail]
  );

  return {
    group,
    setGroup,
    groupMembers,
    setGroupMembers,
    groupSkillsWithRole,
    groupFiles,
    loading,
    loadGroupFiles,
    fetchCompletionPercent,
    handleKickMember,
    handleTransferLeader,
    fetchGroupDetail,
  };
};



