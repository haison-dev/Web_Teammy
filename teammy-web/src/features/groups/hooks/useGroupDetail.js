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


export const useGroupDetail = ({ groupId, t, userInfo }) => {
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
      notify.info(t("error") || "Error", t("failedToFetchProgress") || "Failed to fetch project progress.");
    }
  }, [groupId, t]);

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
      notify.info(t("error") || "Error", t("failedToLoadGroupData") || "Failed to load group data.");
    } finally {
      setLoading(false);
    }
  }, [groupId, t, userInfo]);

  useEffect(() => {
    fetchGroupDetail();
  }, [fetchGroupDetail]);

  const loadGroupFiles = useCallback(async () => {
    if (!groupId) return;
    try {
      const res = await boardApi.listFiles(groupId);
      setGroupFiles(toList(res.data));
    } catch {
      notify.info(t("error") || "Error", t("failedToLoadGroupFiles") || "Failed to load group files.");
      setGroupFiles([]);
    }
  }, [groupId, t]);

  const handleKickMember = useCallback(
    async (memberId, memberName) => {
      if (!groupId || !memberId) return;

      const ok = await confirm({
        title: t("confirmKickMember") || "Remove Member",
        content: `Are you sure you want to remove ${memberName} from the group?`,
        okText: t("remove") || "Remove",
        cancelText: t("cancel") || "Cancel",
        danger: true,
      });
      if (!ok) return false;
      try {
        await groupApi.removeMember(groupId, memberId);
        notify.success(t("success") || "Success", t("memberRemovedSuccessfully") || "Member removed successfully.");
        const membersRes = await groupApi.listMembers(groupId);
        setGroupMembers(normalizeMemberDetailList(Array.isArray(membersRes?.data) ? membersRes.data : [], userInfo || {}));
        return true;
      } catch (error) {
        notify.info(t("error") || "Error", getErrorMessage(error) || t("failedToRemoveMember") || "Failed to remove member.");
        return false;
      }
    },
    [groupId, t, userInfo]
  );


  const handleTransferLeader = useCallback(
    async (member) => {
      if (!groupId || !member) return;

      const memberId = member.id || member.userId || member.userID || member.memberId || member.accountId;
      const memberName = member.name || member.displayName || member.email;

      const ok = await confirm({
        title: t("confirmChangeLeader") || "Change Leader",
        content: `${t("confirmChangeLeaderMessage") || "Are you sure you want to transfer leadership to"} ${memberName}?`,
        okText: t("confirm") || "Confirm",
        cancelText: t("cancel") || "Cancel",
      });
      if (!ok) return;
      try {
        await groupApi.transferLeader(groupId, memberId);
        notify.success(t("leadershipTransferred") || "Leadership transferred", `${memberName} ${t("isNowTheLeader") || "is now the leader"}`);
        try {
          await fetchGroupDetail({ force: true });
        } catch (fetchError) {
          logger.error("Failed to refresh group details:", fetchError);
        }
      } catch (error) {
        notify.info(
          t("failedToTransferLeader") || "Failed to transfer leadership",
          getErrorMessage(error) || t("pleaseTryAgain") || "Please try again.",
        );
      }
    },
    [groupId, t, fetchGroupDetail]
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



