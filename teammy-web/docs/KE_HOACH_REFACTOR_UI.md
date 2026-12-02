# Kế hoạch dựng lại giao diện teammy-web (cập nhật 2026-12-02)

Giao diện cũ dùng Ant Design đã được gỡ bỏ. Toàn bộ logic nằm trong hook; mỗi trang hiện chỉ là `PagePlaceholder`
liệt kê dữ liệu và hành động của hook (mở mục "Dữ liệu và hành động từ hook" trên trang để xem). Giao diện mới viết
bằng **Tailwind thuần**, theo `docs/QUY_CHUAN_FRONTEND.md` mục 8.

Giao diện cũ vẫn xem được trong git. Tìm commit đã xóa file rồi xem bản ngay trước đó:

```bash
git log --oneline --diff-filter=D -- teammy-web/src/features/groups/components/MembersPanel.jsx
git show <hash>^:teammy-web/src/features/groups/components/MembersPanel.jsx
```

## 1. Nền tảng cần làm trước

- `shared/feedback/FeedbackHost.jsx`: thiết kế toast và hộp thoại xác nhận (đang là bản tạm).
- `app/layouts/MainLayout.jsx`, `DashboardLayout.jsx`, `NotificationList.jsx`: thiết kế layout. Logic ở
  `app/layouts/hooks/` (`useSession`, `useInvitationNotifications`, `useDashboardHeader`).
- Component dùng chung nên có: Button, Input/Select/Textarea (nhận `form.bind(name)` và `form.errors[name]`), Modal,
  Table, Tabs, Pagination, Tag/Badge, Avatar, EmptyState, LoadingState, ConfirmDelete (ô gõ "delete" — backlog,
  milestone, task cần gõ đúng "delete" mới xóa).
- Xóa `shared/components/PagePlaceholder.jsx` khi mọi trang đã có giao diện.

## 2. Trang và hook

| Trang (route) | Hook của trang | Hook cho modal / tab con |
| --- | --- | --- |
| `LoginPage` (/login) | `useLoginForm` | — (đã có form tạm dùng được) |
| `HomePage` (/) | `useHomePage` | `useCompleteProfile` (đang có `CompleteProfileForm` tạm) |
| `ProfilePage` (/profile, /profile/:userId) | `useProfilePage` | `useProfileGroups`, `useProfilePosts`, `useProfileSettings` |
| `ForumPage` (/forum) | `useForum` | `useRecruitmentPostForm` (tạo/sửa bài tuyển), `useProfilePostForm` (tạo/sửa bài cá nhân), `useApplyForm`, `useRecruitmentPostDetail`; thẻ bài: `isRecruitmentPostOwner`, `getProfilePostInfo` |
| `DiscoverTopicsPage` (/discover) | `useDiscoverTopics` | thẻ đề tài: `getTopicSelectionState` (trong hook: `getSelectionState`) |
| `MyGroupsPage` (/my-group) | `useMyGroupsPage` | — (form tạo nhóm nằm trong hook) |
| `GroupDetailPage` (/my-group/:id) | `useGroupDetailPage` | `useMembersPanel`, `useAddMember`, `useGroupFiles`, `useGroupPosts`, `useTaskDetail` (truyền `taskBoard`), `useBacklog`, `useMilestones` + `useResolveOverdue`, `useTimeline`, `useProjectReport`, `useFeedbackTab` + `useFeedbackForm` + `useFeedbackStatusForm`, `useQuickTaskForm` (thêm nhanh task trong cột) |
| `WorkspacePage` (/workspace) | `useWorkspacePage` | giống tab workspace của `GroupDetailPage` |
| `MessagesPage` (/messages) | `useMessagesPage` | `useChatWindow` (đang có giao diện tạm dùng được) |
| `MentorDashboardPage` | `useMentorDashboard` | — |
| `MentorDiscoverGroupsPage` | `useMentorDiscoverGroups` | — (đề nghị hướng dẫn nằm trong hook) |
| `MentorInvitationsPage` | `useMentorInvitations` | — |
| `MentorTopicsPage` | `useMentorTopics` | — |
| `MentorGroupsPage` | `useMentorGroups` | — |
| `MentorGroupDetailPage` | `useMentorGroupDetail` | `useMembersPanel` (chỉ xem), `useBacklog`/`useMilestones` với `readOnly`, `useProjectReport`, `useFeedbackTab` (`isMentor: true`) |
| `AdminDashboardPage` | `useAdminDashboard` | biểu đồ theo `majorsData` (recharts) |
| `ManageUsersPage` | `useManageUsers` | `useUserAddForm`, `useUserEditForm` |
| `ImportUsersPage` | `useUserImport` | — |
| `ManageMajorsPage` / `ManagePositionsPage` / `ManageSkillsPage` | `useManageMajors` / `useManagePositions` / `useManageSkills` | — (modal nằm trong hook) |
| `ManageSemestersPage` | `useManageSemesters` | — (form học kỳ và chính sách nằm trong hook) |
| `AuditLogsPage` / `ReportsPage` | `useAuditLogs` / `useReports` | — |
| `ModeratorDashboardPage` | `useModeratorDashboard` | — |
| `GroupManagementPage` | `useGroupManagement` | chi tiết: `detail` (từ `getModeratorGroupSummary`) |
| `TopicManagementPage` | `useTopicManagement` | `useTopicForm` (thêm khi không truyền `topic`, sửa khi có), `useTopicDetail` |
| `ImportTopicsPage` | `useTopicImport` | — |
| `ModeratorAnnouncementsPage` | `useModeratorAnnouncements` | — |

## 3. Lưu ý khi nối giao diện

- Kéo thả kanban: bọc bằng `DndContext` của `@dnd-kit/core` với `sensors` (`useWorkspacePage`) và
  `board.handleDragOver`, `board.handleDragEnd`; thẻ task dùng `useSortable` của `@dnd-kit/sortable`.
- Thứ tự và quyền di chuyển cột: `kanban.columns` (`useKanbanColumns`), đổi chỗ bằng `kanban.moveColumn(id, "left" | "right")`.
- Thông tin thẻ task (quá hạn, số bình luận, chỉ số cột để chọn màu): `getTaskCardInfo(task, columnMeta)`.
- Màu theo trạng thái/vai trò không còn nằm trong code: đặt trong component mới.
- Các hook trong cột "modal / tab con" hiện **chưa được gọi ở đâu** nên mới chỉ qua lint và build, chưa chạy thật.
  Khi nối giao diện cần thử từng luồng với backend.

## 4. Sau khi dựng xong

- Chạy lại kịch bản thử 4 vai trò (đăng nhập, F5 giữ phiên, đăng xuất, SignalR, tải và import tệp).
- Cập nhật `docs/VIEC_CON_LAI.md`.
