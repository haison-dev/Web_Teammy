import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth/store/authStore";
import { announcementApi } from "@/features/announcements/api/announcementApi";
import { announcementQueries } from "@/features/announcements/api/announcementQueries";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { useSemesterSelection } from "@/features/semesters/hooks/useSemesterSelection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { ANNOUNCEMENT_SCOPES, buildAnnouncementTemplate } from "@/features/announcements/utils/announcementTemplates";

export const RECIPIENT_TYPES = ["students", "withoutTopic", "withoutMembers", "withoutGroups"];

const toGroupItem = (g) => ({
  type: "group",
  id: g.groupId,
  name: g.name,
  description: g.description,
  currentMembers: g.currentMembers,
  maxMembers: g.maxMembers,
  status: g.status,
});

/**
 * Gửi thông báo nhắc nhở (moderator) theo học kỳ và chuyên ngành của moderator:
 * nhóm chưa có đề tài, nhóm thiếu thành viên, hoặc sinh viên chưa có nhóm.
 * Tiêu đề/nội dung tự điền theo mẫu cho tới khi người dùng sửa (isDirty); resetTemplate để điền lại.
 */
export const useModeratorAnnouncements = () => {
  const majorId = useAuthStore((state) => state.userInfo?.majorId) || undefined;
  const [filterType, setFilterType] = useState("withoutTopic");
  const [selectedIds, setSelectedIds] = useState([]);
  const [sendToAllStudents, setSendToAllStudents] = useState(false);
  const [chosenMajorId, setStudentMajorId] = useState(null);
  const [recipientPage, setRecipientPage] = useState(1);
  const isGeneral = filterType === "students";
  const studentMajorId = chosenMajorId ?? majorId ?? "";
  const { majors } = useMajors({
    enabled: isGeneral,
    onError: () => notify.error("Không thể tải danh sách chuyên ngành."),
  });
  const [title, setTitleState] = useState("");
  const [msg, setMsgState] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [sending, setSending] = useState(false);
  const { semesters, isLoading: loadingSemesters, selectedSemesterId, setSelectedSemesterId } = useSemesterSelection({
    onError: () => notify.error("Lỗi", "Không thể tải danh sách học kỳ"),
  });

  const overviewQuery = useQuery(announcementQueries.planningOverview(selectedSemesterId, majorId));
  const overview = overviewQuery.isError ? null : overviewQuery.data;
  const studentsQuery = useQuery(announcementQueries.students(selectedSemesterId, studentMajorId || undefined, recipientPage, isGeneral));
  const recipientQuery = isGeneral ? studentsQuery : overviewQuery;
  const studentPage = isGeneral && !studentsQuery.isError ? studentsQuery.data : null;
  const loading = loadingSemesters || recipientQuery.isLoading;
  const error = recipientQuery.isError ? getErrorMessage(recipientQuery.error, "Không thể tải danh sách người nhận.") : "";

  const semester = overview?.semester;
  const semesterId = isGeneral ? selectedSemesterId : semester?.semesterId || overview?.semesterId;
  const templateContext = {
    semesterLabel: overview?.semesterLabel || (semester?.season && semester?.year ? `${semester.season} ${semester.year}` : "Học kỳ"),
    majorLabel: overview?.majorName || "",
    semester,
  };

  const counts = {
    withoutTopic: overview?.groupsWithoutTopicCount || 0,
    withoutMembers: overview?.groupsWithoutMemberCount || 0,
    withoutGroups: overview?.studentsWithoutGroupCount || 0,
  };

  const reminderRecipients = useMemo(() => {
    if (!overview) return [];
    if (filterType === "withoutTopic") return (overview.groupsWithoutTopic || []).map(toGroupItem);
    if (filterType === "withoutMembers") return (overview.groupsWithoutMember || []).map(toGroupItem);
    return (overview.studentsWithoutGroup || []).map((s) => ({
      type: "student",
      id: s.studentId,
      name: s.displayName,
      primaryRole: s.primaryRole,
      skillTags: s.skillTags || [],
    }));
  }, [overview, filterType]);

  const selectedItems = useMemo(() => reminderRecipients.filter((item) => selectedIds.includes(item.id)), [reminderRecipients, selectedIds]);

  const recipients = isGeneral
    ? (studentPage?.items ?? []).map((student) => ({
      type: "student",
      id: student.userId,
      name: student.displayName || student.email,
      email: student.email,
    }))
    : reminderRecipients;
  const recipientTotal = isGeneral ? studentPage?.totalCount ?? 0 : recipients.length;
  const selectedRecipientIds = isGeneral ? selectedIds : selectedItems.map((item) => item.id);
  const allSelected = isGeneral ? sendToAllStudents : recipientTotal > 0 && selectedRecipientIds.length === recipientTotal;
  const selectedCount = isGeneral && sendToAllStudents ? recipientTotal : selectedRecipientIds.length;
  const canSend = !loading && !error && !sending && Boolean(semesterId && selectedCount && title.trim() && msg.trim());

  const clearSelection = () => {
    setSelectedIds([]);
    setSendToAllStudents(false);
  };

  const changeSelectionContext = (setValue) => (value) => {
    setValue(value);
    clearSelection();
    setRecipientPage(1);
  };

  const changeFilterType = (value) => {
    if (value === filterType) return;
    changeSelectionContext(setFilterType)(value);
    setIsDirty(false);
    if (value === "students") {
      setTitleState("");
      setMsgState("");
    }
  };

  useEffect(() => {
    if (isGeneral || !overview || isDirty) return;
    const tpl = buildAnnouncementTemplate(filterType, templateContext, selectedItems);
    setTitleState(tpl.title);
    setMsgState(tpl.content);
    // templateContext suy ra từ overview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterType, overview, selectedItems, isDirty, isGeneral]);

  const resetTemplate = async () => {
    if (!overview) return;
    if (
      isDirty &&
      !(await confirm({
        title: "Dùng lại nội dung mẫu?",
        content: "Nội dung bạn đang sửa sẽ bị thay bằng nội dung mẫu.",
        okText: "Dùng mẫu",
        cancelText: "Hủy",
      }))
    ) {
      return;
    }
    const tpl = buildAnnouncementTemplate(filterType, templateContext, selectedItems);
    setTitleState(tpl.title);
    setMsgState(tpl.content);
    setIsDirty(false);
  };

  const send = async () => {
    if (!canSend) return;

    setSending(true);
    try {
      const scope = ANNOUNCEMENT_SCOPES[filterType];
      await announcementApi.create({
        semesterId,
        scope,
        title: title.trim(),
        content: msg.trim(),
        targetRole: null,
        pinned: false,
        ...(isGeneral
          ? { majorId: studentMajorId || undefined, sendToAllStudents, targetUserIds: sendToAllStudents ? undefined : selectedRecipientIds }
          : scope === "students_without_group" ? { targetUserIds: selectedRecipientIds } : { targetGroupIds: selectedRecipientIds }),
      });
      notify.success("Gửi thành công");
      clearSelection();
      setIsDirty(false);
    } catch (error) {
      notify.error("Lỗi", getErrorMessage(error) || "Gửi thông báo thất bại");
    } finally {
      setSending(false);
    }
    return undefined;
  };

  return {
    loading,
    error,
    retry: recipientQuery.refetch,
    semesters,
    selectedSemesterId,
    setSelectedSemesterId: (id) => {
      changeSelectionContext(setSelectedSemesterId)(id);
      if (!isGeneral) setIsDirty(false);
    },
    isGeneral,
    majors,
    studentMajorId,
    setStudentMajorId: changeSelectionContext(setStudentMajorId),
    semesterLabel: templateContext.semesterLabel,
    majorLabel: isGeneral ? majors.find((major) => major.majorId === studentMajorId)?.majorName || "Tất cả chuyên ngành" : overview ? templateContext.majorLabel || "Tất cả chuyên ngành" : "",
    counts,
    filterType,
    setFilterType: changeFilterType,
    recipients,
    recipientTotal,
    recipientPage: studentPage?.page ?? recipientPage,
    recipientPages: Math.ceil(recipientTotal / (studentPage?.pageSize || 50)),
    setRecipientPage,
    selectedIds: selectedRecipientIds,
    selectedCount,
    allSelected,
    sendToAllStudents,
    toggleSelect: (id) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    selectAll: () => {
      if (isGeneral) {
        setSelectedIds([]);
        setSendToAllStudents(true);
      } else {
        setSelectedIds(recipients.map((item) => item.id));
      }
    },
    clearSelection,
    title,
    setTitle: (value) => {
      setTitleState(value);
      setIsDirty(true);
    },
    message: msg,
    setMessage: (value) => {
      setMsgState(value);
      setIsDirty(true);
    },
    isDirty,
    resetTemplate,
    sending,
    canSend,
    send,
  };
};
