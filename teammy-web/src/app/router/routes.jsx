import { lazy } from "react";
import MainLayout from "@/app/layouts/MainLayout";
import PublicLayout from "@/app/layouts/PublicLayout";
import DashboardLayout from "@/app/layouts/DashboardLayout";
import ProtectedRoute from "./ProtectedRoute";
import { ROUTER_URL } from "@/shared/constants/routes";

// Mentor
const MentorDashboardPage = lazy(() => import("@/features/dashboard/pages/MentorDashboardPage"));
const MentorGroupsPage = lazy(() => import("@/features/groups/pages/MentorGroupsPage"));
const MentorDiscoverGroupsPage = lazy(() => import("@/features/groups/pages/MentorDiscoverGroupsPage"));
const MentorInvitationsPage = lazy(() => import("@/features/invitations/pages/MentorInvitationsPage"));
const MentorTopicsPage = lazy(() => import("@/features/topics/pages/MentorTopicsPage"));
const MentorNotificationsPage = lazy(() => import("@/features/announcements/pages/MentorNotificationsPage"));
const MentorGroupDetailPage = lazy(() => import("@/features/groups/pages/MentorGroupDetailPage"));
const MentorSchedulePage = lazy(() => import("@/features/meetings/pages/MentorSchedulePage"));
const AnnouncementsPage = lazy(() => import("@/features/announcements/pages/AnnouncementsPage"));

// Admin
const AdminDashboardPage = lazy(() => import("@/features/dashboard/pages/AdminDashboardPage"));
const ManageUsersPage = lazy(() => import("@/features/users/pages/ManageUsersPage"));
const ManageMajorsPage = lazy(() => import("@/features/catalog/pages/ManageMajorsPage"));
const ManagePositionsPage = lazy(() => import("@/features/catalog/pages/ManagePositionsPage"));
const ManageSkillsPage = lazy(() => import("@/features/catalog/pages/ManageSkillsPage"));
const AuditLogsPage = lazy(() => import("@/features/reports/pages/AuditLogsPage"));
const ReportsPage = lazy(() => import("@/features/reports/pages/ReportsPage"));
const AdminSettingsPage = lazy(() => import("@/features/dashboard/pages/AdminSettingsPage"));
const ImportUsersPage = lazy(() => import("@/features/users/pages/ImportUsersPage"));
const ManageSemestersPage = lazy(() => import("@/features/semesters/pages/ManageSemestersPage"));
const SemesterStudentsPage = lazy(() => import("@/features/semesters/pages/SemesterStudentsPage"));
const ManageRolesPage = lazy(() => import("@/features/permissions/pages/ManageRolesPage"));

// Common (Public)
const HomePage = lazy(() => import("@/features/home/pages/HomePage"));
const ProfilePage = lazy(() => import("@/features/profile/pages/ProfilePage"));
const DiscoverTopicsPage = lazy(() => import("@/features/topics/pages/DiscoverTopicsPage"));
const MentorDirectoryPage = lazy(() => import("@/features/mentors/pages/MentorDirectoryPage"));
const BookMentorPage = lazy(() => import("@/features/meetings/pages/BookMentorPage"));
const MySchedulePage = lazy(() => import("@/features/schedule/pages/MySchedulePage"));
const ScheduleManagementPage = lazy(() => import("@/features/schedule/pages/ScheduleManagementPage"));
const ForumPage = lazy(() => import("@/features/posts/pages/ForumPage"));
const WorkspacePage = lazy(() => import("@/features/workspace/pages/WorkspacePage"));
const LoginPage = lazy(() => import("@/features/auth/pages/LoginPage"));
const FirstPasswordChangePage = lazy(() => import("@/features/auth/pages/FirstPasswordChangePage"));
const MessagesPage = lazy(() => import("@/features/chat/pages/MessagesPage"));

const ForumModerationPage = lazy(() => import("@/features/posts/pages/ForumModerationPage"));
const TodayPage = lazy(() => import("@/features/todos/pages/TodayPage"));
const MyGroupsPage = lazy(() => import("@/features/groups/pages/MyGroupsPage"));
const GroupDetailPage = lazy(() => import("@/features/groups/pages/GroupDetailPage"));
const UnauthorizedPage = lazy(() => import("@/features/auth/pages/UnauthorizedPage"));

// Moderator
const ModeratorDashboardPage = lazy(() => import("@/features/dashboard/pages/ModeratorDashboardPage"));
const TopicManagementPage = lazy(() => import("@/features/topics/pages/TopicManagementPage"));
const GroupManagementPage = lazy(() => import("@/features/groups/pages/GroupManagementPage"));
const GroupMonitoringPage = lazy(() => import("@/features/groups/pages/GroupMonitoringPage"));
const ModeratorGroupWorkspacePage = lazy(() => import("@/features/groups/pages/ModeratorGroupWorkspacePage"));
const ModeratorAnnouncementsPage = lazy(() => import("@/features/announcements/pages/ModeratorAnnouncementsPage"));
const ImportTopicsPage = lazy(() => import("@/features/topics/pages/ImportTopicsPage"));

const routes = [
  // Trang giới thiệu và đăng nhập: chỉ có header công khai
  {
    element: <PublicLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/login", element: <LoginPage /> },
      { path: ROUTER_URL.COMMON.FIRST_PASSWORD_CHANGE, element: <FirstPasswordChangePage /> },
    ],
  },

  // Hồ sơ cá nhân: dùng topbar ứng dụng
  {
    element: <MainLayout />,
    children: [
      { path: "/profile", element: <ProfilePage /> },
      { path: "/profile/:userId", element: <ProfilePage /> },
    ],
  },

  {
    element: (
      <ProtectedRoute allowedRoles={["student"]} />
    ),
    children: [
      {
        // requireProfile: sinh viên phải hoàn thiện hồ sơ trước khi dùng các trang này.
        element: <MainLayout requireProfile />,
        children: [
          { path: "/today", element: <TodayPage /> },
          { path: "/announcements", element: <AnnouncementsPage /> },
          { path: "/discover", element: <DiscoverTopicsPage /> },
          { path: "/mentors", element: <MentorDirectoryPage /> },
          { path: "/mentors/:mentorId/schedule", element: <BookMentorPage /> },
          { path: "/project-schedule", element: <MySchedulePage /> },
          { path: "/forum", element: <ForumPage /> },
          { path: "/my-group", element: <MyGroupsPage /> },
          { path: "/my-group/:id", element: <GroupDetailPage /> },
          // Không gian làm việc thuộc về nhóm; /workspace mở nhóm dùng gần nhất.
          { path: "/my-group/:id/workspace", element: <WorkspacePage /> },
          { path: "/workspace", element: <WorkspacePage /> },
          { path: "/messages", element: <MessagesPage /> },
          { path: "/messages/:userId", element: <MessagesPage /> },
        ],
      },
    ],
  },

  // Admin
  {
    path: "/admin",
    element: <ProtectedRoute allowedRoles={["admin"]} />,
    children: [
      {
        element: <DashboardLayout role="admin" />,
        children: [
          { index: true, element: <AdminDashboardPage /> },
          { path: "dashboard", element: <AdminDashboardPage /> },
          { path: "announcements", element: <AnnouncementsPage scope="global" /> },
          { path: "users", element: <ManageUsersPage /> },
          { path: "logs", element: <AuditLogsPage /> },
          { path: "moderation", element: <ForumModerationPage /> },
          {
            element: <ProtectedRoute allowedRoles={["admin"]} permission="roles.manage_permissions" />,
            children: [{ path: "roles", element: <ManageRolesPage /> }],
          },
          { path: "settings", element: <AdminSettingsPage /> },
          { path: "import-users", element: <ImportUsersPage /> },
        ],
      },
    ],
  },

  // Mentor
  {
    path: "/mentor",
    element: <ProtectedRoute allowedRoles={["mentor"]} />,
    children: [
      {
        element: <DashboardLayout role="mentor" />,
        children: [
          { index: true, element: <MentorDashboardPage /> },
          { path: "dashboard", element: <MentorDashboardPage /> },
          { path: "discover", element: <MentorDiscoverGroupsPage /> },
          { path: "invitations", element: <MentorInvitationsPage /> },
          { path: "my-topics", element: <MentorTopicsPage /> },
          { path: "my-groups", element: <MentorGroupsPage /> },
          { path: "schedule", element: <MentorSchedulePage /> },
          { path: "project-schedule", element: <MySchedulePage mentor /> },
          { path: "notifications", element: <MentorNotificationsPage /> },
          { path: "announcements", element: <AnnouncementsPage scope="group" /> },
          { path: "my-groups/:id", element: <MentorGroupDetailPage /> },
          { path: "messages", element: <MessagesPage /> },
          { path: "messages/:userId", element: <MessagesPage /> },
          { path: "profile/:userId", element: <ProfilePage /> },
        ],
      },
    ],
  },

  // Moderator
  {
    path: "/moderator",
    // Admin có business.view xem các trang nghiệp vụ ở chế độ chỉ đọc; trang chỉ để ghi vẫn đòi quyền ghi.
    element: <ProtectedRoute allowedRoles={["moderator", "admin"]} rolePermissions={{ admin: "business.view" }} />,
    children: [
      {
        element: <DashboardLayout role="moderator" />,
        children: [
          { index: true, element: <ModeratorDashboardPage /> },
          { path: "dashboard", element: <ModeratorDashboardPage /> },
          { path: "group", element: <GroupManagementPage /> },
          { path: "group/monitoring", element: <GroupMonitoringPage /> },
          { path: "group/:id/workspace", element: <ModeratorGroupWorkspacePage /> },
          { path: "topic", element: <TopicManagementPage /> },
          { path: "semester-students", element: <SemesterStudentsPage /> },
          {
            element: <ProtectedRoute allowedRoles={["moderator", "admin"]} permission={["schedule.manage", "business.view"]} />,
            children: [{ path: "project-schedule", element: <ScheduleManagementPage /> }],
          },
          { path: "semesters", element: <ManageSemestersPage /> },
          { path: "reports", element: <ReportsPage /> },
          { path: "announcements", element: <AnnouncementsPage /> },
          {
            element: <ProtectedRoute allowedRoles={["moderator", "admin"]} permission="announcements.any_scope" />,
            children: [{ path: "notifications", element: <ModeratorAnnouncementsPage /> }],
          },
          {
            element: <ProtectedRoute allowedRoles={["moderator", "admin"]} permission="topics.manage" />,
            children: [{ path: "import-topics", element: <ImportTopicsPage /> }],
          },
          {
            element: <ProtectedRoute allowedRoles={["moderator", "admin"]} permission="catalog.manage" />,
            children: [
              { path: "majors", element: <ManageMajorsPage /> },
              { path: "positions", element: <ManagePositionsPage /> },
              { path: "skills", element: <ManageSkillsPage /> },
            ],
          },
          {
            element: <ProtectedRoute allowedRoles={["moderator", "admin"]} permission={["reports.moderate", "reports.manage_terms"]} />,
            children: [{ path: "reports/moderation", element: <ForumModerationPage /> }],
          },
        ],
      },
    ],
  },

  // Fallback
  {
    path: "/unauthorize",
    element: <UnauthorizedPage />,
  },
];

export default routes;
