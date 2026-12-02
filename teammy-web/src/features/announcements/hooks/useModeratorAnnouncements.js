import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { useAuthStore } from "@/features/auth/store/authStore";
import { announcementApi } from "@/features/announcements/api/announcementApi";
import { useSemesterSelection } from "@/features/semesters/hooks/useSemesterSelection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { ANNOUNCEMENT_SCOPES, buildAnnouncementTemplate } from "@/features/announcements/utils/announcementTemplates";

export const RECIPIENT_TYPES = ["withoutTopic", "withoutMembers", "withoutGroups"];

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
  const { t } = useTranslation();
  const savedUser = useAuthStore((state) => state.userInfo);
  const [filterType, setFilterType] = useState("withoutTopic");
  const [selectedIds, setSelectedIds] = useState([]);
  const [title, setTitleState] = useState("");
  const [msg, setMsgState] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [overview, setOverview] = useState(null);
  const { semesters, selectedSemesterId, setSelectedSemesterId } = useSemesterSelection({
    onError: () => notify.error(t("error") || "Error", t("failedToFetchSemesters") || "Failed to fetch semesters"),
  });

  useEffect(() => {
    if (!selectedSemesterId) {
      setOverview(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    announcementApi
      .getPlanningOverview({ majorId: savedUser?.majorId, semesterId: selectedSemesterId })
      .then((res) => setOverview(res?.data || null))
      .catch((error) =>
        notify.error(t("error") || "Error", getErrorMessage(error) || t("failedToFetchData") || "Failed to fetch data"),
      )
      .finally(() => setLoading(false));
    // Tải lại khi đổi học kỳ hoặc chuyên ngành.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSemesterId, savedUser?.majorId]);

  const semester = overview?.semester;
  const semesterId = semester?.semesterId || overview?.semesterId;
  const templateContext = {
    semesterLabel: overview?.semesterLabel || (semester?.season && semester?.year ? `${semester.season} ${semester.year}` : "this semester"),
    majorLabel: overview?.majorName || "this major",
    semester,
  };

  const counts = {
    withoutTopic: overview?.groupsWithoutTopicCount || 0,
    withoutMembers: overview?.groupsWithoutMemberCount || 0,
    withoutGroups: overview?.studentsWithoutGroupCount || 0,
  };

  const list = useMemo(() => {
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

  const selectedItems = useMemo(() => list.filter((x) => selectedIds.includes(x.id)), [list, selectedIds]);

  // Đổi loại người nhận thì bỏ chọn và dùng lại mẫu.
  useEffect(() => {
    setSelectedIds([]);
    setIsDirty(false);
  }, [filterType]);

  useEffect(() => {
    if (!overview || isDirty) return;
    const tpl = buildAnnouncementTemplate(filterType, templateContext, selectedItems);
    setTitleState(tpl.title);
    setMsgState(tpl.content);
    // templateContext suy ra từ overview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterType, overview, selectedItems, isDirty]);

  const resetTemplate = async () => {
    if (!overview) return;
    if (
      isDirty &&
      !(await confirm({
        title: "Reset to template?",
        content: "Your current edits will be overwritten by the default template.",
        okText: "Reset",
        cancelText: "Cancel",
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
    if (!selectedIds.length) return notify.info(t("pleaseSelectAtLeastOne") || "Please select at least one recipient.");
    if (!title.trim()) return notify.info(t("titleRequired") || "Please enter a title.");
    if (!msg.trim()) return notify.info(t("messageRequired") || "Please enter a message.");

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
        ...(scope === "students_without_group" ? { targetUserIds: selectedIds } : { targetGroupIds: selectedIds }),
      });
      notify.success(t("sentSuccessfully") || "Sent successfully.");
      setSelectedIds([]);
      setIsDirty(false);
    } catch (error) {
      notify.error(t("error") || "Error", getErrorMessage(error) || t("failedToSendNotification") || "Failed to send notification");
    } finally {
      setSending(false);
    }
    return undefined;
  };

  return {
    loading,
    semesters,
    selectedSemesterId,
    setSelectedSemesterId,
    semesterLabel: templateContext.semesterLabel,
    majorLabel: templateContext.majorLabel,
    counts,
    filterType,
    setFilterType,
    recipients: list,
    selectedIds,
    selectedCount: selectedIds.length,
    toggleSelect: (id) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    selectAll: () => setSelectedIds(list.map((x) => x.id)),
    clearSelection: () => setSelectedIds([]),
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
    send,
  };
};
