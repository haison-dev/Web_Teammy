import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useWorkspaceRealtime } from "@/features/workspace/hooks/useWorkspaceRealtime";
import dayjs from "dayjs";
import { milestoneApi } from "@/features/workspace/api/milestoneApi";
import { workspaceKeys, workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { groupKeys } from "@/features/groups/api/groupQueries";
import useMilestoneOverdueActions from "@/features/workspace/hooks/useMilestoneOverdueActions";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";

// Phải khớp danh sách backend chấp nhận (ProjectTrackingRepository.MilestoneStatuses).
export const MILESTONE_STATUSES = ["planned", "in_progress", "completed"];
const EMPTY_FORM = { name: "", description: "", targetDate: "", status: "planned", completedAt: "" };

export const getMilestoneId = (item) => item?.milestoneId || item?.id || null;

/**
 * Trạng thái để hiển thị: mọi hạng mục đã xong thì là "completed", đã có hạng mục xong thì ít nhất "in_progress",
 * còn lại theo trạng thái lưu (dữ liệu cũ "done" coi như "completed").
 */
export const getMilestoneDisplayStatus = (item) => {
  const raw = String(item?.status || "planned").toLowerCase();
  const stored = raw === "done" ? "completed" : raw;
  const done = Number(item?.completedItems || 0);
  const total = Number(item?.totalItems || 0);
  if (total > 0 && done >= total) return "completed";
  if (stored === "planned" && done > 0) return "in_progress";
  return stored;
};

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
 * Ngày trong form dạng "YYYY-MM-DD". Cột mốc và backlog lưu đệm theo nhóm (dùng chung với tab Backlog, Tổng quan).
 */
export const useMilestones = ({ groupId, readOnly = false, groupStatus = "", includeClosed = false }) => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedMilestone, setSelectedMilestone] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [assignMilestoneId, setAssignMilestoneId] = useState(null);
  const [assignBacklogIds, setAssignBacklogIds] = useState([]);
  const [expandedMilestoneId, setExpandedMilestoneId] = useState(null);
  const [overdueDetailsOpenId, setOverdueDetailsOpenId] = useState(null);
  const [resolveMilestone, setResolveMilestone] = useState(null);
  const isGroupClosed = String(groupStatus || "").toLowerCase().includes("closed");
  const canEdit = !readOnly && !isGroupClosed;

  const failed = (error) => notify.info("Hành động thất bại", getErrorMessage(error) || "Vui lòng thử lại.");

  const enabled = Boolean(groupId) && (includeClosed || !isGroupClosed);
  const milestonesQuery = useQuery({ ...workspaceQueries.milestones(groupId), enabled });
  useQueryError(milestonesQuery.error, () => notify.info("Lỗi", "Không thể tải cột mốc"));
  const list = useMemo(() => milestonesQuery.data ?? [], [milestonesQuery.data]);
  const loading = milestonesQuery.isLoading;

  // Mục backlog có thể gán: bỏ các mục ở trạng thái "ready". Lỗi thì để trống.
  const backlogQuery = useQuery({ ...workspaceQueries.backlog(groupId), enabled });
  const backlogOptions = useMemo(
    () =>
      (backlogQuery.data ?? [])
        .filter((item) => (item.status || "").toLowerCase() !== "ready")
        .map((item) => ({ value: item.backlogItemId || item.id || item._id, label: item.title || "Hạng mục backlog" })),
    [backlogQuery.data],
  );

  // Cột mốc đổi thì backlog (gán mốc) và % tiến độ cũng đổi.
  const fetchMilestones = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: workspaceKeys.milestones(groupId) }),
      queryClient.invalidateQueries({ queryKey: groupKeys.project(groupId) }),
    ]);
  const fetchBacklogOptions = () => queryClient.invalidateQueries({ queryKey: workspaceKeys.backlog(groupId) });

  // Người khác sửa cột mốc hoặc backlog: tải lại nền.
  useWorkspaceRealtime(groupId, ["milestone", "backlog"], () => {
    fetchMilestones();
    fetchBacklogOptions();
  }, { enabled: !isGroupClosed });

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
      status: String(item?.status || "planned").toLowerCase() === "done" ? "completed" : item?.status || "planned",
      completedAt: item?.completedAt ? dayjs(item.completedAt).format("YYYY-MM-DD") : "",
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!canEdit || !groupId) return;
    if (!form.name.trim()) {
      notify.info("Lỗi xác thực", "Vui lòng nhập tiêu đề");
      return;
    }
    if (form.targetDate && dayjs(form.targetDate).isBefore(dayjs().startOf("day"))) {
      notify.info("Lỗi xác thực", "Ngày đến hạn không thể là ngày trong quá khứ.");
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
        notify.success("Đã cập nhật cột mốc");
      } else {
        await milestoneApi.create(groupId, payload);
        notify.success("Đã tạo cột mốc");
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
      notify.info("Lỗi xác thực", "Bạn phải nhập 'delete' để xác nhận.");
      return false;
    }
    try {
      await milestoneApi.remove(groupId, id);
      notify.success("Đã xóa cột mốc");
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
      notify.info("Lỗi xác thực", "Vui lòng chọn các mục backlog.");
      return;
    }
    try {
      await milestoneApi.assignBacklogItems(groupId, assignMilestoneId, assignBacklogIds);
      notify.success("Đã gán mục backlog vào cột mốc");
      setAssignMilestoneId(null);
      setAssignBacklogIds([]);
      fetchMilestones();
    } catch (error) {
      failed(error);
    }
  };

  const removeItem = async (milestoneId, backlogItemId) => {
    if (!canEdit || !groupId || !milestoneId || !backlogItemId) return;
    const ok = await confirm({ title: "Gỡ mục khỏi cột mốc?", content: "Mục backlog vẫn còn trong backlog, chỉ không thuộc cột mốc này nữa.", okText: "Gỡ", cancelText: "Hủy" });
    if (!ok) return;
    try {
      await milestoneApi.removeBacklogItem(groupId, milestoneId, backlogItemId);
      notify.success("Đã gỡ mục khỏi cột mốc");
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
    afterItemsMoved: () => Promise.all([overdue.fetchOverdueActions(), fetchMilestones(), fetchBacklogOptions()]),
  };
};
