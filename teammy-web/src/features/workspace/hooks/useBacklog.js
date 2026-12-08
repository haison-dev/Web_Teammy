import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useWorkspaceRealtime } from "@/features/workspace/hooks/useWorkspaceRealtime";
import dayjs from "dayjs";
import { backlogApi } from "@/features/workspace/api/backlogApi";
import { boardApi } from "@/features/workspace/api/boardApi";
import { workspaceKeys, workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { groupKeys } from "@/features/groups/api/groupQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";

export const BACKLOG_PRIORITIES = ["low", "medium", "high"];
export const BACKLOG_CATEGORIES = ["feature", "bug", "chore"];
// Phải khớp danh sách backend chấp nhận (ProjectTrackingRepository.BacklogStatuses).
export const BACKLOG_STATUSES = ["planned", "ready", "in_progress", "blocked", "completed"];
export const BACKLOG_STATUS_LABELS = {
  planned: "Dự kiến",
  ready: "Sẵn sàng",
  in_progress: "Đang làm",
  blocked: "Bị chặn",
  completed: "Hoàn thành",
  archived: "Lưu trữ",
};
// Dữ liệu cũ dùng todo/done.
const LEGACY_STATUS = { todo: "planned", to_do: "planned", done: "completed" };
export const toBacklogStatus = (value) => {
  const key = String(value || "").trim().toLowerCase().replace(/s+/g, "_");
  return LEGACY_STATUS[key] || (BACKLOG_STATUS_LABELS[key] ? key : "planned");
};

const EMPTY_FORM = { title: "", description: "", priority: "medium", category: "feature", storyPoints: 0, dueDate: "", ownerUserId: "", status: "planned" };

const normalizeKey = (value = "") => value.toString().trim().toLowerCase().replace(/\s+/g, "_");
export const getBacklogItemId = (item) => item?.id || item?.backlogId || item?.backlogItemId || item?._id || "";

/** Mục backlog đã xong: trạng thái done/completed hoặc task liên kết nằm ở cột hoàn thành. */
export const isBacklogItemDone = (item, columnMeta = {}) =>
  ["done", "completed"].includes(normalizeKey(item?.status || "")) || Boolean(item?.columnId && columnMeta?.[item.columnId]?.isDone);

/**
 * Backlog của nhóm: danh sách, thêm/sửa (title bắt buộc, storyPoints ≥ 0, hạn không ở quá khứ), xóa (gõ "delete"),
 * đưa mục vào sprint (tạo task ở cột To Do). Nhóm đã đóng thì không tải và không sửa.
 * form.dueDate dạng "YYYY-MM-DD". Danh sách lưu đệm theo nhóm (TanStack Query), dùng chung với tab Cột mốc.
 */
export const useBacklog = ({ groupId, columnMeta = {}, groupMembers = [], onPromoteSuccess, readOnly = false, groupStatus = "", includeClosed = false }) => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const isGroupClosed = String(groupStatus || "").toLowerCase().includes("closed");

  const backlogQuery = useQuery({ ...workspaceQueries.backlog(groupId), enabled: Boolean(groupId) && (includeClosed || !isGroupClosed) });
  const items = useMemo(() => backlogQuery.data ?? [], [backlogQuery.data]);
  const loading = backlogQuery.isLoading;
  // Sửa backlog đổi cả cột mốc và % tiến độ dự án.
  const fetchItems = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: workspaceKeys.backlog(groupId) }),
      queryClient.invalidateQueries({ queryKey: workspaceKeys.milestones(groupId) }),
      queryClient.invalidateQueries({ queryKey: groupKeys.project(groupId) }),
    ]);

  const memberMap = useMemo(() => {
    const map = new Map();
    groupMembers.forEach((m) => {
      const key = m?.id || m?.userId || m?.memberId || m?.userID || m?.accountId || m?.email;
      if (key) map.set(String(key), m);
    });
    return map;
  }, [groupMembers]);

  const columnOptions = useMemo(() => Object.entries(columnMeta || {}).map(([id, meta]) => ({ value: id, label: meta?.title || id })), [columnMeta]);
  const defaultColumnId = useMemo(() => {
    const todo = columnOptions.find((opt) => ["todo", "to_do"].includes(normalizeKey(opt.label || opt.value)));
    return todo?.value || columnOptions[0]?.value || "";
  }, [columnOptions]);

  const failed = (error, title = "Hành động thất bại") =>
    notify.info(title, getErrorMessage(error) || "Vui lòng thử lại.");

  useQueryError(backlogQuery.error, (error) => failed(error, "Không tải được backlog"));

  // Người khác sửa backlog hoặc đưa hạng mục lên bảng: tải lại nền (giữ danh sách hiện có, không nháy).
  useWorkspaceRealtime(groupId, ["backlog"], () => queryClient.invalidateQueries({ queryKey: workspaceKeys.backlog(groupId) }), {
    enabled: !isGroupClosed,
  });

  const openCreate = () => {
    if (readOnly) return;
    setForm(EMPTY_FORM);
    setEditingId(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    if (readOnly) return;
    setEditingId(getBacklogItemId(item));
    setForm({
      title: item?.title || "",
      description: item?.description || "",
      priority: item?.priority || "medium",
      category: item?.category || "feature",
      storyPoints: item?.storyPoints ?? 0,
      dueDate: item?.dueDate ? dayjs(item.dueDate).format("YYYY-MM-DD") : "",
      ownerUserId: item?.ownerUserId || item?.ownerId || "",
      status: toBacklogStatus(item?.status),
    });
    setModalOpen(true);
  };

  const submit = async () => {
    if (!groupId || isGroupClosed) return;
    const title = (form.title || "").trim();
    if (!title) {
      notify.info("Lỗi xác thực", "Vui lòng nhập tiêu đề backlog.");
      return;
    }
    const storyPoints = Number(form.storyPoints);
    if (Number.isNaN(storyPoints) || storyPoints < 0) {
      notify.info("Lỗi xác thực", "Điểm câu chuyện phải là một số hợp lệ lớn hơn hoặc bằng 0.");
      return;
    }
    if (form.dueDate && dayjs(form.dueDate).isBefore(dayjs().startOf("day"))) {
      notify.info("Lỗi xác thực", "Ngày đến hạn không thể là ngày trong quá khứ.");
      return;
    }
    const payload = {
      title,
      description: (form.description || "").trim(),
      priority: form.priority || "medium",
      category: form.category || "feature",
      storyPoints,
      dueDate: form.dueDate ? dayjs(form.dueDate).toISOString() : null,
      ownerUserId: form.ownerUserId || null,
      ...(editingId && { status: toBacklogStatus(form.status) }),
    };
    try {
      if (editingId) {
        await backlogApi.update(groupId, editingId, payload);
        notify.success("Backlog đã cập nhật");
      } else {
        await backlogApi.create(groupId, payload);
        notify.success("Tạo lúc");
      }
      setModalOpen(false);
      setForm(EMPTY_FORM);
      setEditingId(null);
      fetchItems();
    } catch (error) {
      failed(error);
    }
  };

  /** Chỉ đóng hộp thoại sau khi xóa thành công. */
  const deleteItem = async (item, typedConfirmation) => {
    if (readOnly || !groupId || isGroupClosed) return false;
    const id = getBacklogItemId(item);
    if (!id) return false;
    if (String(typedConfirmation || "").toLowerCase() !== "delete") {
      notify.info("Lỗi xác thực", "Bạn phải nhập 'delete' để xác nhận.");
      return false;
    }
    try {
      await backlogApi.archive(groupId, id);
      notify.success("Xóa backlog item thành công", undefined, { duration: 2000 });
      fetchItems();
      return true;
    } catch (error) {
      failed(error);
      return false;
    }
  };

  const unlinkTask = async (item) => {
    if (readOnly || isGroupClosed || !groupId || !item.linkedTaskId) return;
    try {
      await boardApi.unlinkBacklog(groupId, item.linkedTaskId, getBacklogItemId(item));
      notify.success("Đã gỡ liên kết công việc.");
    } catch (error) {
      failed(error);
    } finally {
      await Promise.all([fetchItems(), queryClient.invalidateQueries({ queryKey: workspaceKeys.board(groupId) })]);
    }
  };

  /** Đưa mục vào sprint: tạo task ở cột To Do (hoặc cột đầu tiên). */
  const promote = async (item) => {
    if (readOnly || isGroupClosed || !groupId || !item) return;
    const backlogId = getBacklogItemId(item);
    if (!backlogId) return;
    try {
      await backlogApi.promote(groupId, backlogId, {
        columnId: defaultColumnId,
        taskStatus: "todo",
        taskDueDate: item?.dueDate ? dayjs(item.dueDate).toISOString() : null,
      });
      notify.success("Đã chuyển vào Sprint", "Hạng mục đã được thêm vào sprint hiện tại.");
      fetchItems();
      queryClient.invalidateQueries({ queryKey: workspaceKeys.board(groupId) });
      onPromoteSuccess?.();
    } catch (error) {
      failed(error);
    }
  };

  /** Người phụ trách: { name, avatarUrl } hoặc null. */
  const getOwner = (ownerId) => {
    if (!ownerId) return null;
    const member = memberMap.get(String(ownerId));
    const name = member?.displayName || member?.name || member?.fullName || member?.email;
    return name ? { name, avatarUrl: member?.avatarUrl || member?.avatar || member?.photoUrl || member?.photoURL } : null;
  };

  return {
    loading,
    items,
    totalStoryPoints: items.reduce((sum, cur) => sum + (Number(cur?.storyPoints) || 0), 0),
    isGroupClosed,
    readOnly,
    modalOpen,
    editingId,
    form,
    setField: (field, value) => setForm((prev) => ({ ...prev, [field]: value })),
    openCreate,
    openEdit,
    closeModal: () => setModalOpen(false),
    submit,
    deleteItem,
    unlinkTask,
    promote,
    getOwner,
    isItemDone: (item) => isBacklogItemDone(item, columnMeta),
  };
};
