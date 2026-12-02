/** Loại người nhận → scope gửi lên backend. */
export const ANNOUNCEMENT_SCOPES = {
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
 * @param context   { semesterLabel, majorLabel, semester } (semester có startDate, endDate, policy)
 * @param picked    Người nhận đã chọn; chọn đúng một thì mẫu ghi rõ tên.
 */
export const buildAnnouncementTemplate = (type, { semesterLabel, majorLabel, semester }, picked = []) => {
  const prefix = `[${semesterLabel} - ${majorLabel}]`;
  const { startDate, endDate, policy } = semester || {};

  const semesterLine = startDate && endDate ? `Semester period: ${formatDateDMY(startDate)} → ${formatDateDMY(endDate)}` : "";
  let deadlineLine = "";
  if (type === "withoutTopic" && policy?.topicSelfSelectEnd) {
    deadlineLine = `Topic registration closes on: ${formatDateDMY(policy.topicSelfSelectEnd)}`;
  } else if (type !== "withoutTopic" && policy?.teamSelfSelectEnd) {
    deadlineLine = `Team self-selection closes on: ${formatDateDMY(policy.teamSelfSelectEnd)}`;
  }
  const infoBlock = semesterLine || deadlineLine ? `\n\n${[semesterLine, deadlineLine].filter(Boolean).join("\n")}` : "";
  const one = picked.length === 1 ? picked[0] : null;
  const closing = `\n\nRegards,\nTeammy Moderator`;
  const groupExtra = one ? `\n\nRecipient group: ${one.name || "N/A"}\nMembers: ${one.currentMembers ?? 0}/${one.maxMembers ?? 0}` : "";

  if (type === "withoutTopic") {
    return {
      title: one ? `${prefix} Topic pending — ${one.name || "Selected group"}` : `${prefix} Topic pending`,
      content: `Hello,${infoBlock}\n\nWe noticed that a project topic has not been registered in Teammy yet.${groupExtra}\n\nPlease complete the topic registration before the deadline.${closing}`,
    };
  }
  if (type === "withoutMembers") {
    return {
      title: one ? `${prefix} Team incomplete — ${one.name || "Selected group"}` : `${prefix} Team incomplete`,
      content: `Hello,${infoBlock}\n\nYour team is currently below the required member count for this semester.${groupExtra}\n\nPlease ensure your team reaches the expected size before the deadline.${closing}`,
    };
  }
  const studentExtra = one ? `\n\nRecipient student: ${one.name || "N/A"}\nRole: ${one.primaryRole || "N/A"}` : "";
  return {
    title: one ? `${prefix} No team selected — ${one.name || "Selected student"}` : `${prefix} No team selected`,
    content: `Hello,${infoBlock}\n\nOur records show that you have not joined a project team in Teammy yet.${studentExtra}\n\nPlease make sure you are part of a team before the deadline.${closing}`,
  };
};
