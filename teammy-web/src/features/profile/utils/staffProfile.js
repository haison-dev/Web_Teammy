// Hồ sơ giảng viên / cán bộ (mentor, điều phối viên, quản trị viên): khác hồ sơ sinh viên.

export const ROLE_LABELS = { student: "Sinh viên", mentor: "Giảng viên hướng dẫn", moderator: "Điều phối viên", admin: "Quản trị viên" };

/** Học hàm, học vị viết tắt đứng trước tên. */
export const ACADEMIC_TITLES = ["CN.", "KS.", "ThS.", "TS.", "PGS.TS.", "GS.TS."];

export const normalizeRole = (role) => String(role || "").toLowerCase().replace(/^role[_-]?/, "") || "student";

export const isStaffRole = (role) => normalizeRole(role) !== "student";

/** "TS. Nguyễn Văn A" khi có học vị. */
export const formatStaffName = (name, academicTitle) => (academicTitle ? `${academicTitle} ${name}` : name);

/** Dữ liệu hồ sơ giảng viên từ API (staff có thể null với hồ sơ chưa điền). */
export const toStaff = (staff) => ({
  academicTitle: staff?.academicTitle || "",
  department: staff?.department || "",
  researchAreas: Array.isArray(staff?.researchAreas) ? staff.researchAreas : [],
  bio: staff?.bio || "",
  officeHours: staff?.officeHours || "",
});
