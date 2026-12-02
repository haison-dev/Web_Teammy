import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { backlogApi } from "@/features/workspace/api/backlogApi";
import { toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";

export const BACKLOG_PRIORITIES = ["low", "medium", "high"];
export const BACKLOG_CATEGORIES = ["feature", "bug", "chore"];
export const BACKLOG_STATUSES = ["todo", "in_progress", "done"];

const EMPTY_FORM = { title: "", description: "", priority: "medium", category: "feature", storyPoints: 0, dueDate: "", ownerUserId: "", status: "todo" };

const normalizeKey = (value = "") => value.toString().trim().toLowerCase().replace(/\s+/g, "_");
export const getBacklogItemId = (item) => item?.id || item?.backlogId || item?.backlogItemId || item?._id || "";

/** Mục backlog đã xong: trạng thái done/completed hoặc task liên kết nằm ở cột hoàn thành. */
export const isBacklogItemDone = (item, columnMeta = {}) =>
  ["done", "completed"].includes(normalizeKey(item?.status || "")) || Boolean(item?.columnId && columnMeta?.[item.columnId]?.isDone);

/**
 * Backlog của nhóm: danh sách, thêm/sửa (title bắt buộc, storyPoints ≥ 0, hạn không ở quá khứ), xóa (gõ "delete"),
 * đưa mục vào sprint (tạo task ở cột To Do). Nhóm đã đóng thì không tải và không sửa.
 * form.dueDate dạng "YYYY-MM-DD". refreshToken đổi thì tải lại.
 */
export const useBacklog = ({ groupId, columnMeta = {}, groupMembers = [], onPromoteSuccess, readOnly = false, groupStatus = "", refreshToken = 0 }) => {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const isGroupClosed = String(groupStatus || "").toLowerCase().includes("closed");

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

  const failed = (error, titleKey = "actionFailed", fallback = "Action failed") =>
    notify.info(t(titleKey) || fallback, getErrorMessage(error) || t("pleaseTryAgain") || "Please try again.");

  const fetchItems = async () => {
    if (!groupId || isGroupClosed) return;
    setLoading(true);
    try {
      setItems(toList((await backlogApi.list(groupId)).data));
    } catch (error) {
      failed(error, "failedLoadBacklog", "Failed to load backlog");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, groupStatus, refreshToken]);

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
      status: normalizeKey(item?.status) || "todo",
    });
    setModalOpen(true);
  };

  const submit = async () => {
    if (!groupId || isGroupClosed) return;
    const title = (form.title || "").trim();
    if (!title) {
      notify.info(t("validationError") || "Missing title", t("titleRequired") || "Please enter a backlog title.");
      return;
    }
    const storyPoints = Number(form.storyPoints);
    if (Number.isNaN(storyPoints) || storyPoints < 0) {
      notify.info(t("validationError") || "Validation Error", t("storyPointsMustBeNumber") || "Story points must be a valid number greater than or equal to 0.");
      return;
    }
    if (form.dueDate && dayjs(form.dueDate).isBefore(dayjs().startOf("day"))) {
      notify.info(t("validationError") || "Validation Error", t("dueDateCannotBePast") || "Due date cannot be in the past.");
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
      ...(editingId && { status: form.status || "todo" }),
    };
    try {
      if (editingId) {
        await backlogApi.update(groupId, editingId, payload);
        notify.success(t("updated") || "Backlog updated");
      } else {
        await backlogApi.create(groupId, payload);
        notify.success(t("created") || "Backlog created");
      }
      setModalOpen(false);
      setForm(EMPTY_FORM);
      setEditingId(null);
      fetchItems();
    } catch (error) {
      failed(error);
    }
  };

  /** Xóa (lưu trữ) mục backlog; người dùng phải gõ "delete". Trả true khi đã gửi yêu cầu. */
  const deleteItem = async (item, typedConfirmation) => {
    if (readOnly || !groupId || isGroupClosed) return false;
    const id = getBacklogItemId(item);
    if (!id) return false;
    if (String(typedConfirmation || "").toLowerCase() !== "delete") {
      notify.info(t("validationError") || "Validation Error", t("mustTypeDelete") || "You must type 'delete' to confirm.");
      return false;
    }
    try {
      await backlogApi.archive(groupId, id);
      notify.success(t("backlogItemDeletedSuccess") || "Backlog item deleted successfully", undefined, { duration: 2000 });
      fetchItems();
    } catch (error) {
      failed(error);
    }
    return true;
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
      notify.success(t("movedToSprintTitle") || "Moved to Sprint", t("movedToSprintDesc") || "Item has been added to the current sprint.");
      fetchItems();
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
    promote,
    getOwner,
    isItemDone: (item) => isBacklogItemDone(item, columnMeta),
  };
};
