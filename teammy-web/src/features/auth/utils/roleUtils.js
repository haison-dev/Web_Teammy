// Vai trò từ backend có thể là mảng, chuỗi phân tách bằng dấu phẩy hoặc có tiền tố "ROLE_".
export const normalizeRole = (role) =>
  String((Array.isArray(role) ? role[0] : role) || "")
    .toLowerCase()
    .replace(/^role[_-]?/i, "")
    .trim();

export const toRoleList = (role) => {
  if (!role) return [];
  const roles = Array.isArray(role) ? role : String(role).split(",");
  return roles.map(normalizeRole).filter(Boolean);
};

export const STAFF_ROLES = Object.freeze(["admin", "moderator", "mentor"]);

export const isStaffRole = (role) => STAFF_ROLES.includes(normalizeRole(role));

// Trang đầu tiên sau khi đăng nhập, theo vai trò.
const HOME_PATHS = {
  student: "/forum",
  admin: "/admin/dashboard",
  mentor: "/mentor/dashboard",
  moderator: "/moderator/dashboard",
};

export const getHomePath = (role) => HOME_PATHS[normalizeRole(role)] ?? "/";
