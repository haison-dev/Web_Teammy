import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { milestoneApi } from "@/features/workspace/api/milestoneApi";
import { backlogApi } from "@/features/workspace/api/backlogApi";
import useMilestoneOverdueActions from "@/features/workspace/hooks/useMilestoneOverdueActions";
import { toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";

export const MILESTONE_STATUSES = ["planned", "in_progress", "done"];
const EMPTY_FORM = { name: "", description: "", targetDate: "", status: "planned", completedAt: "" };

export const getMilestoneId = (item) => item?.milestoneId || item?.id || null;

export const getMilestoneProgress = (item) => ({
  percent: Number(item?.completionPercent || 0),
  done: Number(item?.completedItems || 0),
  total: Number(item?.totalItems || 0),
});

/** Quá hạn: backend đánh dấu, hoặc hạn đã qua mà còn mục chưa xong. */
export const getMilestoneOverdueInfo = (item) => {
  if (!item) return { isOverdue: false, incompleteCount: 0, overdueDays: 0 };
  const { done, total } = getMilestoneProgress(item);
  const incompleteCount = Math.max(0, total - done);
  const due = item.targetDate ? dayjs(item.targetDate).startOf("day") : null;
  const pastDue = Boolean(due?.isValid() && due.isBefore(dayjs().startOf("day")));
  return {
    isOverdue: Boolean(item.isOverdue || (pastDue && incompleteCount > 0)),
    /** Được phép chuyển mục sang milestone khác khi đã quá hạn (kể cả khi đã xong hết). */
    canMoveItems: Boolean(item.isOverdue || pastDue),
    incompleteCount,
    overdueDays: pastDue ? dayjs().startOf("day").diff(due, "day") : 0,
  };
};

export const isMilestoneItemDone = (item) => ["done", "completed"].includes(String(item?.status || "").toLowerCase());

/**
 * Milestone của nhóm: danh sách, thêm/sửa (tên bắt buộc, hạn không ở quá khứ), xóa (gõ "delete"),
 * gán/bỏ mục backlog, xem và xử lý milestone quá hạn (gia hạn hoặc chuyển mục chưa xong).
 * Ngày trong form dạng "YYYY-MM-DD".
 */
export const useMilestones = ({ groupId, readOnly = false, groupStatus = "", refreshToken = 0 }) => {
  const { t } = useTranslation();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedMilestone, setSelectedMilestone] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [assignMilestoneId, setAssignMilestoneId] = useState(null);
  const [assignBacklogIds, setAssignBacklogIds] = useState([]);
  const [backlogOptions, setBacklogOptions] = useState([]);
  const [expandedMilestoneId, setExpandedMilestoneId] = useState(null);
  const [overdueDetailsOpenId, setOverdueDetailsOpenId] = useState(null);
  const [resolveMilestone, setResolveMilestone] = useState(null);
  const isGroupClosed = String(groupStatus || "").toLowerCase().includes("closed");
  const canEdit = !readOnly && !isGroupClosed;

  const failed = (error) => notify.info(t("actionFailed") || "Action failed", getErrorMessage(error) || t("pleaseTryAgain") || "Please try again.");

  const fetchMilestones = async () => {
    if (!groupId || isGroupClosed) return;
    setLoading(true);
    try {
      setList(toList((await milestoneApi.list(groupId)).data));
    } catch {
      notify.info(t("error") || "Error", t("failedLoadMilestones") || "Failed to load milestones");
    } finally {
      setLoading(false);
    }
  };

  // Mục backlog có thể gán: bỏ các mục ở trạng thái "ready".
  const fetchBacklogOptions = async () => {
    if (!groupId || isGroupClosed) return;
    try {
      setBacklogOptions(
        toList((await backlogApi.list(groupId)).data)
          .filter((item) => (item.status || "").toLowerCase() !== "ready")
          .map((item) => ({ value: item.backlogItemId || item.id || item._id, label: item.title || "Backlog item" })),
      );
    } catch {
      // Không tải được gợi ý thì để trống.
    }
  };

  useEffect(() => {
    fetchMilestones();
    fetchBacklogOptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, groupStatus, refreshToken]);

  // Milestone đang xem phần quá hạn: ưu tiên hộp thoại xử lý, sau đó tới phần chi tiết đang mở.
  const overdueMilestone = useMemo(() => {
    const activeId = resolveMilestone ? getMilestoneId(resolveMilestone) : overdueDetailsOpenId;
    if (!activeId) return null;
    return list.find((item) => String(getMilestoneId(item)) === String(activeId)) || resolveMilestone;
  }, [resolveMilestone, overdueDetailsOpenId, list]);

  const overdue = useMilestoneOverdueActions({
    groupId,
    milestone: overdueMilestone,
    isActive: Boolean(overdueMilestone),
    t,
    onRefresh: fetchMilestones,
    onExtended: (nextDate) => setForm((prev) => ({ ...prev, targetDate: dayjs(nextDate).format("YYYY-MM-DD") })),
  });

  const openCreate = () => {
    if (readOnly) return;
    setSelectedMilestone(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    if (readOnly) return;
    setSelectedMilestone(item);
    setForm({
      name: item?.name || "",
      description: item?.description || "",
      targetDate: item?.targetDate ? dayjs(item.targetDate).format("YYYY-MM-DD") : "",
      status: item?.status || "planned",
      completedAt: item?.completedAt ? dayjs(item.completedAt).format("YYYY-MM-DD") : "",
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!canEdit || !groupId) return;
    if (!form.name.trim()) {
      notify.info(t("validationError") || "Validation error", t("pleaseEnterTitle") || "Please enter title");
      return;
    }
    if (form.targetDate && dayjs(form.targetDate).isBefore(dayjs().startOf("day"))) {
      notify.info(t("validationError") || "Validation error", t("dueDateCannotBePast") || "Due date cannot be in the past.");
      return;
    }
    const payload = {
      name: form.name.trim(),
      description: (form.description || "").trim(),
      targetDate: form.targetDate ? dayjs(form.targetDate).format("YYYY-MM-DD") : null,
      ...(selectedMilestone && {
        status: form.status || "planned",
        completedAt: form.completedAt ? dayjs(form.completedAt).toISOString() : null,
      }),
    };
    try {
      if (selectedMilestone) {
        await milestoneApi.update(groupId, getMilestoneId(selectedMilestone), payload);
        notify.success(t("updated") || "Updated");
      } else {
        await milestoneApi.create(groupId, payload);
        notify.success(t("created") || "Created");
      }
      setModalOpen(false);
      setSelectedMilestone(null);
      setForm(EMPTY_FORM);
      fetchMilestones();
    } catch (error) {
      failed(error);
    }
  };

  /** Xóa milestone; người dùng phải gõ "delete". */
  const remove = async (item, typedConfirmation) => {
    if (!canEdit) return false;
    const id = getMilestoneId(item);
    if (!id) return false;
    if (String(typedConfirmation || "").toLowerCase() !== "delete") {
      notify.info(t("validationError") || "Validation Error", t("mustTypeDelete") || "You must type 'delete' to confirm.");
      return false;
    }
    try {
      await milestoneApi.remove(groupId, id);
      notify.success(t("deleted") || "Deleted");
      fetchMilestones();
    } catch (error) {
      failed(error);
    }
    return true;
  };

  const openAssign = (item) => {
    if (readOnly) return;
    setAssignMilestoneId(getMilestoneId(item));
    setAssignBacklogIds([]);
  };

  const assign = async () => {
    if (!canEdit || !groupId || !assignMilestoneId || !assignBacklogIds.length) {
      notify.info(t("validationError") || "Validation error", t("pleaseSelectItems") || "Please select backlog items.");
      return;
    }
    try {
      await milestoneApi.assignBacklogItems(groupId, assignMilestoneId, assignBacklogIds);
      notify.success(t("updated") || "Updated");
      setAssignMilestoneId(null);
      setAssignBacklogIds([]);
      fetchMilestones();
    } catch (error) {
      failed(error);
    }
  };

  const removeItem = async (milestoneId, backlogItemId) => {
    if (!canEdit || !groupId || !milestoneId || !backlogItemId) return;
    const ok = await confirm({ title: t("confirm") || "Confirm", content: t("remove") || "Remove?", okText: t("remove") || "Remove", cancelText: t("cancel") || "Cancel" });
    if (!ok) return;
    try {
      await milestoneApi.removeBacklogItem(groupId, milestoneId, backlogItemId);
      notify.success(t("deleted") || "Deleted");
      fetchMilestones();
      fetchBacklogOptions();
    } catch (error) {
      failed(error);
    }
  };

  return {
    loading,
    milestones: list,
    canEdit,
    isGroupClosed,
    modalOpen,
    selectedMilestone,
    form,
    setField: (field, value) => setForm((prev) => ({ ...prev, [field]: value })),
    openCreate,
    openEdit,
    closeModal: () => setModalOpen(false),
    save,
    remove,
    assignOpen: Boolean(assignMilestoneId),
    backlogOptions,
    assignBacklogIds,
    setAssignBacklogIds,
    openAssign,
    closeAssign: () => setAssignMilestoneId(null),
    assign,
    removeItem,
    expandedMilestoneId,
    toggleDetails: (id) => setExpandedMilestoneId((prev) => (prev === id ? null : id)),
    overdueDetailsOpenId,
    toggleOverdueDetails: (item) => {
      const id = getMilestoneId(item);
      if (id) setOverdueDetailsOpenId((prev) => (prev === id ? null : id));
    },
    resolveMilestone,
    openResolve: setResolveMilestone,
    closeResolve: () => setResolveMilestone(null),
    /** Dữ liệu và thao tác quá hạn của milestone đang xem (xem useMilestoneOverdueActions). */
    overdue,
    /** Gọi sau khi chuyển mục quá hạn thành công. */
    afterItemsMoved: () => {
      overdue.fetchOverdueActions();
      fetchMilestones();
    },
  };
};
