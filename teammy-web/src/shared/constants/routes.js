// State gửi kèm khi chuyển về trang chủ để mở modal đăng nhập (đọc ở useLoginFromRoute).
export const LOGIN_ROUTE_STATE = { login: true };

export const ROUTER_URL = {
  COMMON: {
    HOME: "/",
    FIRST_PASSWORD_CHANGE: "/doi-mat-khau-lan-dau",
    DISCOVER: "/discover",
    FORUM: "/forum",
    MY_GROUPS: "/my-group",
    WORKSPACE: "/workspace",
    PROJECT_DETAIL: "/project-detail",
    PROFILE: "/profile",
  },
  ADMIN: {
    DASHBOARD: "/admin",
    USERS: "/admin/users",
  },
  MENTOR: {
    BASE: "/mentor",
    MY_GROUPS: "/mentor/my-groups",
    DISCOVER: "/mentor/discover",
    INVITATIONS: "/mentor/invitations",
    MY_TOPICS: "/mentor/my-topics",
  },
  MODERATOR: {
    TOPICS: "/moderator/topics",
    GROUPS: "/moderator/groups",
  },
  STUDENT: {
    PROJECT: "/student/my-group",
    DISCOVER: "/student/discover",
  },
};
