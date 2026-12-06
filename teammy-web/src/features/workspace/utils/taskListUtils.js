const normalizeKey = (value = "") => (value || "").toString().trim().toLowerCase();

/** "To Do" → "to_do". */
export const normalizeTitle = (value = "") => value.toLowerCase().replace(/\s+/g, "_");

/** "to_do" → "To Do". */
export const formatStatusLabel = (value = "") => value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** Bộ lọc trạng thái gửi lên API: "All" → undefined, "todo" → "to_do". */
export const toApiStatusFilter = (value = "") => {
  const normalized = normalizeKey(value);
  if (!normalized || normalized === "all") return undefined;
  return normalized === "todo" ? "to_do" : normalized;
};
/** Ghép người được gán của task với danh sách thành viên để có tên, email, ảnh. */
const normalizeAssignees = (assignees, groupMembers = []) => {
  const list = Array.isArray(assignees) ? assignees : assignees ? [assignees] : [];
  return list
    .map((assignee) => {
      if (!assignee) return null;
      const rawId = assignee.id || assignee.userId || assignee.memberId || assignee.email || assignee;
      const matched = groupMembers.find(
        (member) =>
          normalizeKey(member.id) === normalizeKey(rawId) ||
          normalizeKey(member.userId) === normalizeKey(rawId) ||
          normalizeKey(member.email) === normalizeKey(rawId),
      );
      const fallbackName = assignee.name || assignee.displayName || assignee.fullName || assignee.email || rawId || "";
      const source = matched || assignee;
      return {
        id: matched ? matched.id || rawId : rawId || fallbackName || "",
        name: matched ? matched.name || matched.displayName || matched.fullName || fallbackName || rawId || "" : fallbackName || rawId || "",
        email: source.email || "",
        avatarUrl: source.avatarUrl || source.avatarURL || source.photoUrl || source.photoURL || "",
      };
    })
    .filter((item) => item && (item.id || item.name));
};

/** Chuẩn hóa task cho dạng danh sách. */
export const normalizeListTask = (task, groupMembers) => {
  if (!task) return null;
  const status = task.status || task.columnId || task.state || "";
  return {
    id: task.id || task.taskId || task._id,
    columnId: task.columnId || status || "",
    title: task.title || task.name || "",
    description: task.description || "",
    priority: (task.priority || "").toLowerCase(),
    status,
    dueDate: task.dueDate || task.deadline || task.targetDate || task.endDate || null,
    assignees: normalizeAssignees(task.assignees || task.assignee || task.members || [], groupMembers),
    comments: task.comments || task.commentResponses || [],
  };
};
