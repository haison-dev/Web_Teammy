import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { invitationApi } from "@/features/invitations/api/invitationApi";
import { groupApi } from "@/features/groups/api/groupApi";
import { topicApi } from "@/features/topics/api/topicApi";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { majorApi } from "@/features/catalog/api/majorApi";
import { notify } from "@/shared/feedback/feedbackStore";
import { formatSemesterValue, toOptionArray, uniqueOptions } from "@/features/semesters/utils/semesterUtils";

export const INVITATION_TABS = ["all", "pending", "accepted", "rejected"];

const normalizeStatus = (status = "") => status.toString().toLowerCase();
const isRejectedStatus = (status) => ["rejected", "declined"].includes(normalizeStatus(status));
const firstList = (...lists) => lists.find((list) => Array.isArray(list) && list.length > 0) || [];

export const getInvitationSemester = (inv) =>
  formatSemesterValue(inv.semesterLabel || inv.semesterName || inv.semesterCode || inv.semester || inv.semesterId) ||
  formatSemesterValue(inv.semester);
const getInvitationSemesterId = (inv) => inv.semesterId || inv.semester?.id || inv.semester?.semesterId || inv.semester?.semester_id || "";
const getInvitationMajorId = (inv) => inv.majorId || inv.major?.id || inv.major?.majorId || "";
const getInvitationMajorName = (inv) => inv.majorName || inv.major?.name || inv.major?.title || "";
export const getInvitationMembers = (inv) => ({ current: inv.currentMembers ?? inv.memberCount ?? 0, max: inv.maxMembers ?? inv.capacity ?? 0 });

/** Bổ sung thông tin nhóm và đề tài cho lời mời (API lời mời chỉ có một phần). */
const enrichInvitation = async (invitation) => {
  let group = null;
  if (invitation.groupId) {
    try {
      const res = await groupApi.getById(invitation.groupId);
      group = res?.data || res || null;
    } catch {
      group = null;
    }
  }
  let topic = null;
  const topicId = invitation.topicId || group?.topic?.id || group?.topicId;
  if (topicId) {
    try {
      const res = await topicApi.getById(topicId);
      topic = res?.data || res || null;
    } catch {
      topic = null;
    }
  }
  return {
    ...invitation,
    groupName: invitation.groupName || group?.name || group?.title,
    description: invitation.description || group?.description,
    currentMembers: invitation.currentMembers ?? group?.currentMembers,
    maxMembers: invitation.maxMembers ?? group?.maxMembers,
    skills: firstList(invitation.skills, group?.skills),
    semester: invitation.semester || group?.semester || group?.semesterLabel,
    semesterLabel: invitation.semesterLabel || group?.semesterLabel || group?.semester,
    topicTitle: invitation.topicTitle || topic?.title || group?.topic?.title || group?.topicName,
    topicDescription: invitation.topicDescription || topic?.description || group?.topic?.description,
    topicSkills: firstList(invitation.topicSkills, topic?.skills, group?.topic?.skills),
    topic: group?.topic || invitation.topic,
    major: group?.major || invitation.major,
    mentor: group?.mentor || invitation.mentor,
    mentors: group?.mentors || invitation.mentors,
  };
};

/**
 * Lời mời hướng dẫn nhóm gửi tới mentor: danh sách (kèm thông tin nhóm và đề tài), tab theo trạng thái,
 * lọc theo học kỳ/chuyên ngành, chấp nhận/từ chối, xem chi tiết nhóm và thành viên.
 */
export const useMentorInvitations = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [filters, setFilters] = useState({ semesterId: "all", majorId: "all" });
  const [semesterOptions, setSemesterOptions] = useState([]);
  const [majorOptions, setMajorOptions] = useState([]);
  const [filtersLoading, setFiltersLoading] = useState(false);
  const [acceptingId, setAcceptingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [groupDetailOpen, setGroupDetailOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [groupMembers, setGroupMembers] = useState([]);
  const [loadingGroupDetail, setLoadingGroupDetail] = useState(false);
  const [loadingGroupMembers, setLoadingGroupMembers] = useState(false);

  const formatSemesterLabel = (value) => formatSemesterValue(value) || t("updating") || "Updating";
  const getInvitationTopic = (inv) => inv.topicTitle || inv.topic?.title || t("topicUndefined") || "Topic not set";

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await invitationApi.list();
        setInvitations(await Promise.all((Array.isArray(res?.data) ? res.data : []).map(enrichInvitation)));
      } catch {
        setInvitations([]);
      } finally {
        setLoading(false);
      }
    })();

    (async () => {
      setFiltersLoading(true);
      try {
        const [semesterRes, majorRes] = await Promise.all([semesterApi.list(), majorApi.list()]);
        const updating = normalizeStatus(t("updating") || "Updating");
        setSemesterOptions(
          toOptionArray(semesterRes?.data ?? semesterRes)
            .map((item) => ({ id: item.id || item.semesterId || item._id, label: formatSemesterLabel(item) }))
            .filter((item) => item.id && item.label && normalizeStatus(item.label) !== updating),
        );
        setMajorOptions(
          toOptionArray(majorRes?.data ?? majorRes)
            .map((item) => ({ id: item.id || item.majorId || item._id, label: item.name || item.title || item.majorName || "" }))
            .filter((item) => item.id && item.label),
        );
      } catch {
        setSemesterOptions([]);
        setMajorOptions([]);
      } finally {
        setFiltersLoading(false);
      }
    })();
    // Chỉ tải lần đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setStatus = (invitation, status) => {
    const invitationId = invitation.invitationId || invitation.id;
    setInvitations((prev) =>
      prev.map((inv) => (inv.id === invitation.id || inv.invitationId === invitationId ? { ...inv, status } : inv)),
    );
  };

  const accept = async (invitation) => {
    const invitationId = invitation.invitationId || invitation.id;
    if (acceptingId === invitationId) return;
    setAcceptingId(invitationId);
    try {
      await invitationApi.accept(invitationId);
      // Giữ lời mời trong danh sách, chỉ đổi trạng thái.
      setStatus(invitation, "accepted");
      notify.success(t("accepted") || "Accepted");
    } catch {
      notify.warning(t("acceptInvitationFailed") || "Accept invitation failed", t("pleaseTryAgainLater") || "Please try again later.");
    } finally {
      setAcceptingId(null);
    }
  };

  const reject = async (invitation) => {
    const invitationId = invitation.invitationId || invitation.id;
    if (rejectingId === invitationId) return;
    setRejectingId(invitationId);
    try {
      await invitationApi.decline(invitationId);
      setStatus(invitation, "rejected");
      notify.info(t("invitationRejected") || "Invitation rejected");
    } catch {
      notify.warning(t("rejectInvitationFailed") || "Reject invitation failed", t("pleaseTryAgainLater") || "Please try again later.");
    } finally {
      setRejectingId(null);
    }
  };

  const filteredInvitations = invitations.filter((inv) => {
    const status = normalizeStatus(inv.status);
    if (activeTab === "pending" && status !== "pending") return false;
    if (activeTab === "accepted" && status !== "accepted") return false;
    if (activeTab === "rejected" && !isRejectedStatus(status)) return false;
    if (filters.semesterId !== "all" && String(getInvitationSemesterId(inv)) !== String(filters.semesterId)) return false;
    if (filters.majorId !== "all" && String(getInvitationMajorId(inv)) !== String(filters.majorId)) return false;
    return true;
  });

  const derivedSemesterOptions = uniqueOptions(
    invitations.map((inv) => ({ id: getInvitationSemesterId(inv), label: formatSemesterLabel(getInvitationSemester(inv)) })).filter((item) => item.id),
  );
  const derivedMajorOptions = uniqueOptions(
    invitations.map((inv) => ({ id: getInvitationMajorId(inv), label: getInvitationMajorName(inv) })).filter((item) => item.id && item.label),
  );

  const openGroupDetail = async (invitation) => {
    if (!invitation?.groupId) return;
    setSelectedGroup({
      id: invitation.groupId,
      name: invitation.groupName || t("groupUnnamed") || "Unnamed group",
      topic: invitation.topicTitle || t("topicUndefined") || "Topic not set",
      topicDescription: invitation.topicDescription || invitation.topic?.description || "",
      description: invitation.description || "",
      members: invitation.currentMembers || 0,
      maxMembers: invitation.maxMembers || 0,
      skills: invitation.skills || [],
      topicSkills: invitation.topicSkills || [],
      semesterLabel: formatSemesterLabel(getInvitationSemester(invitation)),
    });
    setGroupMembers([]);
    setGroupDetailOpen(true);

    setLoadingGroupDetail(true);
    try {
      const g = (await groupApi.getById(invitation.groupId)).data || {};
      setSelectedGroup({
        id: g.id || invitation.groupId,
        name: g.name || g.title || invitation.groupName || t("groupUnnamed") || "Unnamed group",
        topic: g.topic?.title || g.topicName || invitation.topicTitle || t("topicUndefined") || "Topic not set",
        topicDescription: g.topic?.description || invitation.topicDescription || "",
        description: g.description || "",
        members: g.currentMembers || g.memberCount || 0,
        maxMembers: g.maxMembers || g.capacity || 0,
        skills: Array.isArray(g.skills) ? g.skills : [],
        topicSkills: Array.isArray(g.topic?.skills) ? g.topic.skills : [],
        semesterLabel: formatSemesterLabel(
          g.semester?.name ||
            g.semester?.semesterName ||
            g.semester?.code ||
            g.semester?.semesterCode ||
            g.semesterLabel ||
            g.semester ||
            getInvitationSemester(invitation),
        ),
      });
    } catch {
      // Giữ thông tin tạm lấy từ lời mời.
    } finally {
      setLoadingGroupDetail(false);
    }

    setLoadingGroupMembers(true);
    try {
      const res = await groupApi.listMembers(invitation.groupId);
      setGroupMembers(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setGroupMembers([]);
      notify.warning(t("loadGroupMembersFailed") || "Failed to load group members");
    } finally {
      setLoadingGroupMembers(false);
    }
  };

  const openMemberProfile = (member) => {
    const memberId = member.id || member.userId || member.userID || member.memberId;
    if (!memberId) return;
    setGroupDetailOpen(false);
    navigate(`/mentor/profile/${memberId}`);
  };

  const countBy = (predicate) => invitations.filter((inv) => predicate(inv.status)).length;

  return {
    loading,
    invitations: filteredInvitations,
    counts: {
      pending: countBy((s) => normalizeStatus(s) === "pending"),
      accepted: countBy((s) => normalizeStatus(s) === "accepted"),
      rejected: countBy(isRejectedStatus),
    },
    activeTab,
    setActiveTab,
    filters,
    setFilter: (name, value) => setFilters((prev) => ({ ...prev, [name]: value })),
    filtersLoading,
    semesterOptions: semesterOptions.length > 0 ? semesterOptions : derivedSemesterOptions,
    majorOptions: majorOptions.length > 0 ? majorOptions : derivedMajorOptions,
    getInvitationTopic,
    getInvitationSemester,
    getInvitationMembers,
    acceptingId,
    rejectingId,
    accept,
    reject,
    groupDetailOpen,
    selectedGroup,
    groupMembers,
    loadingGroupDetail,
    loadingGroupMembers,
    openGroupDetail,
    closeGroupDetail: () => setGroupDetailOpen(false),
    openMemberProfile,
  };
};
