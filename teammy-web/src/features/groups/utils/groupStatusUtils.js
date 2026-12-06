/** Nhóm đã đóng hẳn (không tính trạng thái đang chờ đóng): chỉ xem, không sửa. */
export const isGroupClosedStatus = (status) => {
  const value = String(status || "").toLowerCase();
  if (!value || value.includes("pending_close") || value.includes("pending-close")) return false;
  return value.includes("closed");
};

/** Nhóm đang chờ mentor duyệt yêu cầu đóng. */
export const isPendingCloseStatus = (status) => {
  const value = String(status || "").toLowerCase();
  return value.includes("pending_close") || value.includes("pending-close");
};

export const WORKSPACE_TABS = ["kanban", "list", "backlog", "milestones", "timeline", "reports"];
