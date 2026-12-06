/** Loại người nhận → scope gửi lên backend. */
export const ANNOUNCEMENT_SCOPES = {
  students: "students",
  withoutTopic: "groups_without_topic",
  withoutMembers: "groups_understaffed",
  withoutGroups: "students_without_group",
};

/** "YYYY-MM-DD" → "DD/MM/YYYY". */
export const formatDateDMY = (dateStr) => {
  if (!dateStr || typeof dateStr !== "string") return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
};

/** Chữ cái đầu của hai từ đầu tiên trong tên. */
export const getInitials = (name = "") => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
};

/**
 * Tiêu đề và nội dung mẫu cho thông báo nhắc nhở.
 * @param type      "withoutTopic" | "withoutMembers" | "withoutGroups"
 * @param context   { semesterLabel, majorLabel, semester } (semester có startDate, endDate, policy; majorLabel có thể trống)
 * @param picked    Người nhận đã chọn; chọn đúng một thì mẫu ghi rõ tên.
 */
export const buildAnnouncementTemplate = (type, { semesterLabel, majorLabel, semester }, picked = []) => {
  const prefix = `[${[semesterLabel, majorLabel].filter(Boolean).join(" - ")}]`;
  const { startDate, endDate, policy } = semester || {};

  const semesterLine = startDate && endDate ? `Thời gian học kỳ: ${formatDateDMY(startDate)} → ${formatDateDMY(endDate)}` : "";
  let deadlineLine = "";
  if (type === "withoutTopic" && policy?.topicSelfSelectEnd) {
    deadlineLine = `Hạn chọn đề tài: ${formatDateDMY(policy.topicSelfSelectEnd)}`;
  } else if (type !== "withoutTopic" && policy?.teamSelfSelectEnd) {
    deadlineLine = `Hạn tự lập nhóm: ${formatDateDMY(policy.teamSelfSelectEnd)}`;
  }
  const infoLines = [semesterLine, deadlineLine].filter(Boolean);
  const infoBlock = infoLines.length ? `\n\n${infoLines.join("\n")}` : "";
  const one = picked.length === 1 ? picked[0] : null;
  const closing = "\n\nTrân trọng,\nĐiều phối viên Teammy";
  const groupExtra = one ? `\n\nNhóm nhận thông báo: ${one.name || "Chưa đặt tên"}\nSĩ số: ${one.currentMembers ?? 0}/${one.maxMembers ?? 0}` : "";

  if (type === "withoutTopic") {
    return {
      title: one ? `${prefix} Nhóm chưa có đề tài: ${one.name || "nhóm được chọn"}` : `${prefix} Nhóm chưa có đề tài`,
      content: `Chào các bạn,${infoBlock}\n\nNhóm của bạn chưa đăng ký đề tài trên Teammy.${groupExtra}\n\nVui lòng chọn đề tài và mời mentor trước hạn.${closing}`,
    };
  }
  if (type === "withoutMembers") {
    return {
      title: one ? `${prefix} Nhóm chưa đủ thành viên: ${one.name || "nhóm được chọn"}` : `${prefix} Nhóm chưa đủ thành viên`,
      content: `Chào các bạn,${infoBlock}\n\nNhóm của bạn chưa đạt sĩ số tối thiểu của học kỳ.${groupExtra}\n\nVui lòng tuyển thêm thành viên trước hạn.${closing}`,
    };
  }
  const roleLine = one?.primaryRole ? `\nVị trí mong muốn: ${one.primaryRole}` : "";
  const studentExtra = one ? `\n\nSinh viên nhận thông báo: ${one.name || "Chưa có tên"}${roleLine}` : "";
  return {
    title: one ? `${prefix} Sinh viên chưa có nhóm: ${one.name || "sinh viên được chọn"}` : `${prefix} Sinh viên chưa có nhóm`,
    content: `Chào bạn,${infoBlock}\n\nBạn chưa tham gia nhóm đồ án nào trên Teammy.${studentExtra}\n\nVui lòng vào một nhóm hoặc tự lập nhóm trước hạn.${closing}`,
  };
};
