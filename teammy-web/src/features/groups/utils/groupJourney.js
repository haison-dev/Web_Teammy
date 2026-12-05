// Lộ trình của một nhóm từ lúc lập đến khi làm đồ án, dùng chung cho trang Việc cần làm và trang nhóm.
// Điều kiện khớp với backend (GroupService.EvaluateActivationReadinessAsync): đạt sĩ số tối thiểu, có đề tài, mentor đã nhận.

/**
 * @param g { status, members, maxMembers, minMembers, hasTopic, hasMentor }
 * @returns { steps: [{ key, label, done }], currentIndex, doneCount }
 */
export const getGroupJourney = ({ status, members = 0, maxMembers = 0, minMembers = maxMembers, hasTopic = false, hasMentor = false }) => {
  const s = String(status || "").toLowerCase();
  const activated = s === "active" || s === "pending_close" || s === "closed";

  const steps = [
    { key: "create", label: "Lập nhóm", done: true },
    { key: "members", label: "Đủ thành viên", done: activated || (minMembers > 0 && members >= minMembers) },
    { key: "topic", label: "Chọn đề tài", done: activated || hasTopic },
    { key: "mentor", label: "Mentor nhận", done: activated || hasMentor },
    { key: "confirm", label: "Xác nhận nhóm", done: activated },
    { key: "work", label: "Làm đồ án", done: s === "closed" },
  ];

  const firstOpen = steps.findIndex((step) => !step.done);
  return {
    steps,
    currentIndex: firstOpen === -1 ? steps.length - 1 : firstOpen,
    doneCount: steps.filter((step) => step.done).length,
  };
};
