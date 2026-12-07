import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { scheduleApi } from "@/features/schedule/api/scheduleApi";
import { scheduleKeys, scheduleQueries } from "@/features/schedule/api/scheduleQueries";
import { formatDate, groupBy, sessionDay } from "@/features/schedule/utils/scheduleUtils";
import { useSemesterSelection } from "@/features/semesters/hooks/useSemesterSelection";
import { usePermission } from "@/features/auth/hooks/usePermission";
import { getErrorMessage } from "@/shared/api/apiError";
import { confirm, notify, showDialog } from "@/shared/feedback/feedbackStore";
import { useFileDownload } from "@/shared/hooks/useFileDownload";

const NONE = [];

/** Hiện cảnh báo không chặn (ví dụ nhóm gặp lại cùng giảng viên) sau khi lưu. */
export const showScheduleWarnings = (title, warnings) => {
  if (warnings?.length) showDialog({ title, content: warnings.join("\n") });
};

/**
 * Quản lý lịch đồ án của học kỳ: mốc review và bảo vệ, buổi của từng nhóm, nhập Excel.
 * Không có quyền schedule.manage (admin xem chỉ đọc) thì chỉ xem.
 */
export const useScheduleManagement = () => {
  const queryClient = useQueryClient();
  const canEdit = usePermission("schedule.manage");
  const { semesters, selectedSemesterId: semesterId, setSelectedSemesterId } = useSemesterSelection();
  const schedule = useQuery(scheduleQueries.semester(semesterId));
  const groups = useQuery(scheduleQueries.groups(semesterId, canEdit));
  const [chosenMilestoneId, setMilestoneId] = useState("");
  const [view, setView] = useState("day");
  const [milestoneModal, setMilestoneModal] = useState(null);
  const [sessionModal, setSessionModal] = useState(null);
  const [importing, setImporting] = useState(false);
  const template = useFileDownload(scheduleApi.downloadTemplate, "lich-do-an.xlsx");

  const milestones = schedule.data?.milestones ?? NONE;
  const milestone = milestones.find((m) => m.milestoneId === chosenMilestoneId) ?? milestones[0] ?? null;
  const sessions = (schedule.data?.sessions ?? NONE).filter((s) => s.milestoneId === milestone?.milestoneId);
  const scheduledGroupIds = new Set(sessions.map((s) => s.groupId));

  const refresh = () => queryClient.invalidateQueries({ queryKey: scheduleKeys.all() });

  const run = async (action, success) => {
    try {
      await action();
      notify.success(success);
      await refresh();
    } catch (error) {
      notify.error("Không thể hoàn tất", getErrorMessage(error, "Vui lòng thử lại."));
    }
  };

  const removeMilestone = async (target) => {
    if (!await confirm({ title: "Xóa mốc", content: `Xóa mốc ${target.name}? Mốc phải chưa có buổi nào.`, okText: "Xóa", danger: true })) return;
    await run(() => scheduleApi.removeMilestone(target.milestoneId), "Đã xóa mốc.");
  };

  const removeSession = async (target) => {
    if (!await confirm({ title: "Xóa buổi", content: `Xóa buổi của nhóm ${target.groupName}? Nhóm và giảng viên sẽ nhận thông báo.`, okText: "Xóa", danger: true })) return;
    await run(() => scheduleApi.removeSession(target.sessionId), "Đã xóa buổi.");
  };

  const importInputProps = {
    type: "file",
    accept: ".xlsx",
    disabled: importing || !milestone,
    onChange: async (event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file || !milestone) return;
      setImporting(true);
      try {
        const { data } = await scheduleApi.importFile(milestone.milestoneId, file);
        notify.success(`Đã nhập ${data?.count ?? 0} buổi vào ${milestone.name}.`);
        showScheduleWarnings("Cảnh báo khi nhập lịch", data?.warnings);
        await refresh();
      } catch (error) {
        notify.error("Nhập lịch thất bại", getErrorMessage(error, "Vui lòng kiểm tra tệp."));
      } finally {
        setImporting(false);
      }
    },
  };

  const groupedSessions = [...groupBy(sessions, view === "day" ? sessionDay : (s) => s.room.trim().toUpperCase())]
    .map(([key, items]) => ({ key, label: view === "day" ? formatDate(key) : `Phòng ${items[0].room}`, items }))
    .sort((a, b) => a.key.localeCompare(b.key));

  return {
    canEdit,
    semesters,
    semesterId,
    chooseSemester: (id) => {
      setSelectedSemesterId(id);
      setMilestoneId("");
    },
    loading: schedule.isPending && Boolean(semesterId),
    error: schedule.error ? getErrorMessage(schedule.error, "Không tải được lịch.") : "",
    milestones,
    milestone,
    chooseMilestone: setMilestoneId,
    view,
    setView,
    groupedSessions,
    sessionCount: sessions.length,
    // Nhóm chưa có buổi trong mốc đang chọn: chỗ moderator còn phải xếp.
    unscheduledGroups: (groups.data ?? NONE).filter((g) => !scheduledGroupIds.has(g.groupId)),
    groups: groups.data ?? NONE,
    milestoneModal,
    openMilestone: (target = null) => setMilestoneModal({ milestone: target }),
    closeMilestone: () => setMilestoneModal(null),
    sessionModal,
    openSession: (target = null, groupId = "") => setSessionModal({ session: target, groupId }),
    closeSession: () => setSessionModal(null),
    refresh,
    removeMilestone,
    removeSession,
    importing,
    importInputProps,
    downloadTemplate: template.download,
    downloadingTemplate: template.isDownloading,
  };
};
