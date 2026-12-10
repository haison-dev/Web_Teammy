// Diễn giải một bản ghi nhật ký hoạt động (ActivityLogDto) thành câu tiếng Việt cho luồng hoạt động và chuông.

// Các hành động mới do backend ghi kèm câu bắt đầu bằng động từ ("đã tạo công việc 'X'."), nên chỉ cần thêm tên người làm.
const SENTENCE_ACTIONS = /^(TASK|COLUMN|COMMENT|BACKLOG|MILESTONE|RECRUITMENT|MEETING)_/;

const GROUP_ACTIONS = {
  GROUP_CREATED: ({ actor }) => `${actor} đã tạo nhóm.`,
  GROUP_MEMBER_INVITED: ({ actor, target }) => `${actor} đã mời ${target || "một thành viên"} vào nhóm.`,
  GROUP_MEMBER_JOINED: ({ actor, target }) => `${target || actor} đã tham gia nhóm.`,
  GROUP_MEMBER_LEFT: ({ actor }) => `${actor} đã rời nhóm.`,
  GROUP_MEMBER_REMOVED: ({ target }) => `${target || "Một thành viên"} đã bị xóa khỏi nhóm.`,
  GROUP_LEADER_CHANGED: ({ target }) => `${target || "Một thành viên"} trở thành trưởng nhóm mới.`,
  GROUP_CLOSE_REQUESTED: ({ actor }) => `${actor} đã gửi yêu cầu đóng nhóm.`,
  GROUP_CLOSED_BY_MENTOR: () => "Mentor đã đóng nhóm.",
  GROUP_CLOSE_REJECTED: () => "Mentor đã từ chối yêu cầu đóng nhóm.",
  GROUP_CONFIRMED_ACTIVE: () => "Nhóm đã được xác nhận và bắt đầu hoạt động.",
  GROUP_AUTO_ACTIVATED: () => "Nhóm tự động bắt đầu hoạt động.",
  GROUP_AUTO_CLOSED: () => "Nhóm đã tự động đóng.",
  MENTOR_REQUEST_CREATED: () => "Mentor đã giao yêu cầu mới cho nhóm.",
  MENTOR_REQUEST_SUBMITTED: ({ actor }) => `${actor} đã nộp bài cho yêu cầu của mentor.`,
  MENTOR_REQUEST_REVIEWED: () => "Mentor đã duyệt bài nộp của nhóm.",
  MENTOR_REQUEST_CANCELLED: () => "Mentor đã hủy một yêu cầu.",
};

const NOTIFICATION_TITLES = {
  TASK_ASSIGNED: "Bạn được giao việc",
  MENTOR_REQUEST_CREATED: "Mentor giao yêu cầu mới",
  MENTOR_REQUEST_SUBMITTED: "Nhóm đã nộp bài",
  MENTOR_REQUEST_REVIEWED: "Mentor đã duyệt bài nộp",
  DELIVERABLE_SUBMITTED: "Nhóm đã nộp sản phẩm",
  MEETING_REQUESTED: "Yêu cầu đặt lịch hẹn",
  MEETING_CONFIRMED: "Lịch hẹn được xác nhận",
  MEETING_REJECTED: "Lịch hẹn bị từ chối",
  MEETING_CANCELLED: "Lịch hẹn bị hủy",
  MEETING_UPDATED: "Lịch hẹn được cập nhật",
  MEETING_RESCHEDULED: "Lịch hẹn được dời giờ",
  TASK_MOVED: "Công việc được chuyển cột",
  TASK_DELETED: "Công việc đã bị xóa",
  COMMENT_ADDED: "Bình luận mới",
  MILESTONE_CREATED: "Cột mốc mới",
  extend_target_date: "Cột mốc được gia hạn",
  move_incomplete_tasks: "Cột mốc thay đổi",
  RECRUITMENT_POST_CREATED: "Nhóm đăng bài tuyển thành viên",
  GROUP_MEMBER_JOINED: "Thành viên mới",
  GROUP_MEMBER_LEFT: "Thành viên rời nhóm",
  GROUP_MEMBER_REMOVED: "Thành viên bị xóa khỏi nhóm",
  GROUP_LEADER_CHANGED: "Đổi trưởng nhóm",
};

export const describeActivity = (activity = {}) => {
  const actor = activity.actorDisplayName || "Một thành viên";
  const target = activity.targetDisplayName;
  const { action, message } = activity;

  if (SENTENCE_ACTIONS.test(action || "") && message) return `${actor} ${message}`;
  const describe = GROUP_ACTIONS[action];
  if (describe) return describe({ actor, target });
  return message || "Có hoạt động mới trong nhóm.";
};

/** Tiêu đề và nội dung của một thông báo ở chuông, tạo từ hoạt động của nhóm. */
export const describeGroupNotification = (activity = {}) => {
  let text = describeActivity(activity);
  // Chuông chỉ gửi cho người được giao, nên nói thẳng "cho bạn".
  if (activity.action === "TASK_ASSIGNED") text = text.replace(" đã giao công việc", " đã giao cho bạn công việc");
  return {
    title: NOTIFICATION_TITLES[activity.action] || "Hoạt động của nhóm",
    message: text,
  };
};
