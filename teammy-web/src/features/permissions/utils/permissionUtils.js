// Bốn vai trò cố định, theo thứ tự cột trên trang phân quyền.
export const MANAGED_ROLES = Object.freeze([
  { key: "admin", label: "Quản trị viên" },
  { key: "moderator", label: "Điều phối viên" },
  { key: "mentor", label: "Giảng viên hướng dẫn" },
  { key: "student", label: "Sinh viên" },
]);

/**
 * Ô quyền không đổi được: quyền khóa của admin (luôn bật) và quyền chỉ giao cho admin (luôn tắt ở vai trò khác).
 * Trả về lý do để hiển thị, hoặc chuỗi rỗng nếu đổi được.
 */
export const getLockReason = (permission, role) => {
  if (role === "admin" && permission.lockedForAdmin) return "Quyền khóa của quản trị viên, không thể bỏ.";
  if (role !== "admin" && permission.adminOnly) return "Chỉ giao được cho quản trị viên.";
  return "";
};
