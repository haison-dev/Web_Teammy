import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invitationApi } from "@/features/invitations/api/invitationApi";
import { invitationKeys } from "@/features/invitations/api/invitationQueries";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { topicQueries } from "@/features/topics/api/topicQueries";
import { useSemesters } from "@/features/semesters/hooks/useSemesters";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { queryClient as sharedQueryClient } from "@/shared/api/queryClient";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { toList } from "@/shared/utils/collection";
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

// Lỗi khi lấy thêm thông tin thì bỏ qua, giữ dữ liệu sẵn có của lời mời.
const fetchOrNull = (options) => sharedQueryClient.fetchQuery(options).catch(() => null);

/** Bổ sung thông tin nhóm và đề tài cho lời mời (API lời mời chỉ có một phần). Dùng bộ đệm nhóm/đề tài. */
const enrichInvitation = async (invitation) => {
  const group = invitation.groupId ? await fetchOrNull(groupQueries.detail(invitation.groupId)) : null;
  const topicId = invitation.topicId || group?.topic?.id || group?.topicId;
  const topic = topicId ? await fetchOrNull(topicQueries.detail(topicId)) : null;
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("all");
  const [filters, setFilters] = useState({ semesterId: "all", majorId: "all" });
  const [acceptingId, setAcceptingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [groupDetailOpen, setGroupDetailOpen] = useState(false);
  // Thông tin tạm lấy từ lời mời, hiện ngay trong lúc tải chi tiết nhóm.
  const [selectedInvitation, setSelectedInvitation] = useState(null);

  const formatSemesterLabel = (value) => formatSemesterValue(value) || "Đang cập nhật";
  const getInvitationTopic = (inv) => inv.topicTitle || inv.topic?.title || "Chưa xác định đề tài";

  const listKey = invitationKeys.mentor();
  const invitationsQuery = useQuery({
    queryKey: listKey,
    queryFn: async () => Promise.all(toList((await invitationApi.list())?.data).map(enrichInvitation)),
  });
  const invitations = invitationsQuery.data ?? [];
  const loading = invitationsQuery.isLoading;

  const { semesters, isLoading: semestersLoading } = useSemesters();
  const { majors, isLoading: majorsLoading } = useMajors();
  const filtersLoading = semestersLoading || majorsLoading;
  const semesterOptions = useMemo(() => {
    const updating = normalizeStatus("Đang cập nhật");
    return toOptionArray(semesters)
      .map((item) => ({ id: item.id || item.semesterId || item._id, label: formatSemesterValue(item) || "Đang cập nhật" }))
      .filter((item) => item.id && item.label && normalizeStatus(item.label) !== updating);
  }, [semesters]);
  const majorOptions = useMemo(
    () =>
      toOptionArray(majors)
        .map((item) => ({ id: item.id || item.majorId || item._id, label: item.name || item.title || item.majorName || "" }))
        .filter((item) => item.id && item.label),
    [majors],
  );

  // Chi tiết và thành viên của nhóm đang xem (tải khi mở hộp thoại, lưu đệm).
  const viewingGroupId = groupDetailOpen ? selectedInvitation?.groupId : null;
  const groupQuery = useQuery({ ...groupQueries.detail(viewingGroupId), enabled: Boolean(viewingGroupId) });
  const membersQuery = useQuery({ ...groupQueries.members(viewingGroupId), enabled: Boolean(viewingGroupId) });
  useQueryError(membersQuery.error, () => notify.warning("Không tải được danh sách thành viên"));
  const groupMembers = membersQuery.data ?? [];

  const selectedGroup = useMemo(() => {
    const invitation = selectedInvitation;
    if (!invitation) return null;
    const g = groupQuery.data;
    if (!g) {
      return {
        id: invitation.groupId,
        name: invitation.groupName || "Nhóm Chưa Đặt Tên",
        topic: invitation.topicTitle || "Chưa xác định đề tài",
        topicDescription: invitation.topicDescription || invitation.topic?.description || "",
        description: invitation.description || "",
        members: invitation.currentMembers || 0,
        maxMembers: invitation.maxMembers || 0,
        skills: invitation.skills || [],
        topicSkills: invitation.topicSkills || [],
        semesterLabel: formatSemesterValue(getInvitationSemester(invitation)) || "Đang cập nhật",
      };
    }
    return {
      id: g.id || invitation.groupId,
      name: g.name || g.title || invitation.groupName || "Nhóm Chưa Đặt Tên",
      topic: g.topic?.title || g.topicName || invitation.topicTitle || "Chưa xác định đề tài",
      topicDescription: g.topic?.description || invitation.topicDescription || "",
      description: g.description || "",
      members: g.currentMembers || g.memberCount || 0,
      maxMembers: g.maxMembers || g.capacity || 0,
      skills: Array.isArray(g.skills) ? g.skills : [],
      topicSkills: Array.isArray(g.topic?.skills) ? g.topic.skills : [],
      semesterLabel:
        formatSemesterValue(
          g.semester?.name ||
            g.semester?.semesterName ||
            g.semester?.code ||
            g.semester?.semesterCode ||
            g.semesterLabel ||
            g.semester ||
            getInvitationSemester(invitation),
        ) || "Đang cập nhật",
    };
  }, [selectedInvitation, groupQuery.data]);

  // Giữ lời mời trong danh sách, chỉ đổi trạng thái trong bộ đệm.
  const setStatus = (invitation, status) => {
    const invitationId = invitation.invitationId || invitation.id;
    queryClient.setQueryData(listKey, (prev) =>
      (prev || []).map((inv) => (inv.id === invitation.id || inv.invitationId === invitationId ? { ...inv, status } : inv)),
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
      // Mình thành mentor của nhóm: danh sách nhóm hướng dẫn đổi.
      queryClient.invalidateQueries({ queryKey: groupQueries.mine().queryKey });
      notify.success("Đã chấp nhận");
    } catch {
      notify.warning("Chấp nhận lời mời thất bại.", "Vui lòng thử lại sau.");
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
      notify.info("Lời mời bị từ chối.");
    } catch {
      notify.warning("Từ chối lời mời thất bại.", "Vui lòng thử lại sau.");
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

  const openGroupDetail = (invitation) => {
    if (!invitation?.groupId) return;
    setSelectedInvitation(invitation);
    setGroupDetailOpen(true);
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
    loadingGroupDetail: groupQuery.isLoading && Boolean(viewingGroupId),
    loadingGroupMembers: membersQuery.isLoading && Boolean(viewingGroupId),
    openGroupDetail,
    closeGroupDetail: () => setGroupDetailOpen(false),
    openMemberProfile,
  };
};
