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

const formatFileSize = (bytes) => {
  if (!bytes) return "N/A";
  const kb = bytes / 1024;
  return kb < 1024 ? `${kb.toFixed(2)} KB` : `${(kb / 1024).toFixed(2)} MB`;
};

/** Tệp của nhóm để hiển thị: { id, name, description, owner, size, fileType, url, date }. */
export const toGroupFileItem = (f, idx) => ({
  id: f.fileId || f.id || idx,
  name: f.fileName || f.name || `File ${idx + 1}`,
  description: f.description || f.fileName || f.name || `File ${idx + 1}`,
  owner: f.uploadedBy || f.owner || "Team",
  size: formatFileSize(f.fileSize || f.size),
  fileType: String(f.fileType || f.type || "").split("/")[1]?.toUpperCase() || "",
  url: f.fileUrl || f.downloadUrl || f.url || "#",
  date: f.createdAt ? new Date(f.createdAt) : null,
});

export const WORKSPACE_TABS = ["kanban", "list", "backlog", "milestones", "timeline", "reports"];
