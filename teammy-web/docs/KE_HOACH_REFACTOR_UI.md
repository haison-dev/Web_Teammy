# Kế hoạch refactor UI teammy-web (lập 2026-12-02, bắt đầu 21:00 cùng ngày)

Điều kiện bắt đầu: đã chạy thử frontend với API local (đăng nhập bằng cookie, F5 giữ phiên, đăng xuất, SignalR,
tải và import tệp). Chưa qua bước này thì làm bước 0 trước.

Quy tắc chung: theo `docs/QUY_CHUAN_FRONTEND.md`. Không đổi hành vi hay API trong đợt này. Sau mỗi bước chạy
`npm run build` và `npx eslint src --quiet`, rồi commit riêng từng bước.

## 0. Chạy thử end-to-end (ĐÃ XONG 2026-12-02 — chạy lại ở bước 6)

- Chạy API (`dotnet run --project Teammy.Api --launch-profile http`) và `npm run dev`. Database local cần người dùng cho phép.
- Đăng nhập lần lượt bằng 4 tài khoản seed (`*@teammy.local`), đi qua các màn chính của mỗi vai trò.

## 1. Nền tảng giao diện

- Gom màu, bo góc, font vào theme antd (`ConfigProvider` trong `app/App.jsx`) và biến Tailwind (`index.css`, `@theme`).
  Màu đang viết cứng nhiều nhất: `#FF7A00` (49 chỗ), `#43D08A`, `#3182ED`, `#627084`, `#292A2E`.
- Thay prop antd đã lỗi thời: `bordered` → `variant`, `bodyStyle` → `styles.body`, `destroyOnClose` → `destroyOnHidden`.
  Sửa cảnh báo `useForm is not connected` ở `/admin/users`, `/admin/skills`.
- Chọn một quy ước: antd cho component có tương tác (form, bảng, modal), Tailwind cho bố cục và khoảng cách.
  Bỏ dần các nút, input tự viết bằng thẻ HTML thuần.

## 2. Component dùng chung (`shared/components`)

- `PageHeader` (tiêu đề, mô tả, khu nút), `EmptyState`, `StatusTag` (map trạng thái → màu, dùng cho group/topic/task/invitation),
  `UserAvatar` (gom logic `avatarFromEmail`), `ConfirmButton`.
- Loading thống nhất bằng `LoadingState` và `Skeleton` của antd. Bỏ các spinner tự vẽ và hiệu ứng gradient lặp lại.

## 3. Layout

- `Navbar.jsx` (815 dòng): tách menu người dùng, chuông thông báo và lời mời thành component riêng.
- `DashboardLayout`/`DashboardHeader`/`DashboardSidebar`: thống nhất khung trang cho admin, moderator, mentor.
- Kiểm tra hiển thị ở màn hình hẹp (390px) cho các trang của student.

## 4. Tách các trang lớn (mỗi trang một commit)

Theo thứ tự ưu tiên:

1. `groups/pages/GroupDetailPage.jsx` (1772 dòng) và `MentorGroupDetailPage.jsx` (967): dùng chung phần đầu trang,
   tab và bảng thành viên; đưa logic sang hook `useGroupDetail`.
2. `workspace/components/kanban/TaskModal.jsx` (1009), `WorkspacePage.jsx` (996), `MilestonesTab.jsx`, `BacklogTab.jsx`.
3. `groups/components/MembersPanel.jsx` (1005).
4. `invitations/pages/MentorInvitationsPage.jsx` (907), `profile/components/CompleteProfileModal.jsx` (905).
5. `posts/pages/ForumPage.jsx`, `groups/pages/MyGroupsPage.jsx`, `announcements/pages/ModeratorAnnouncementsPage.jsx`.

Mục tiêu: mỗi file dưới khoảng 400 dòng; trang chỉ ghép component, gọi dữ liệu qua hook (`useApiQuery`).

## 5. Bản dịch

- Tách `shared/i18n/translations.js` theo feature; thay các chuỗi viết cứng (nhiều chỗ còn tiếng Việt, tiếng Anh trộn lẫn)
  bằng `t(...)`.

## 6. Kết thúc

- Chạy lại kịch bản ở bước 0, cập nhật `docs/VIEC_CON_LAI.md`.
