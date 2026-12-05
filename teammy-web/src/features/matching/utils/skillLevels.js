// Thang cấp độ kỹ năng khớp backend (SkillScale): 1–4, trọng số 1–3.
export const SKILL_LEVELS = [
  { value: 1, label: "Biết cơ bản" },
  { value: 2, label: "Làm được khi có hướng dẫn" },
  { value: 3, label: "Tự làm được" },
  { value: 4, label: "Có thể hướng dẫn người khác" },
];

export const SKILL_WEIGHTS = [
  { value: 1, label: "Thấp" },
  { value: 2, label: "Vừa" },
  { value: 3, label: "Cao" },
];

export const skillLevelLabel = (level) => SKILL_LEVELS.find((item) => item.value === Number(level))?.label ?? "Chưa đánh giá";

// Tên vai trò hiển thị cho kết quả gom nhóm (mã vai trò từ backend).
export const FORMATION_ROLE_LABELS = { frontend: "Frontend", backend: "Backend", mobile: "Mobile", devops: "DevOps", qa: "QA" };

export const matchTone = (percent) => {
  if (percent == null) return "neutral";
  if (percent >= 75) return "green";
  if (percent >= 50) return "amber";
  return "neutral";
};
