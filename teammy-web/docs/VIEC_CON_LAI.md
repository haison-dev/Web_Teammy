# Việc còn lại sau đợt refactor teammy-web (ghi ngày 2026-12-01)

## Trạng thái hiện tại

- `npm run build`: chạy được. `npx eslint src --quiet`: 0 lỗi. Cảnh báo `exhaustive-deps` vẫn còn.
- Đã thử bằng Edge headless với API giả lập: 33/33 route hiển thị, 16/16 luồng đạt (đăng nhập, lỗi `ResponseData`,
  401, tải và import tệp, đổi ngôn ngữ, đăng xuất). Sau đó có thêm `notifyError` vào 14 khối `catch`;
  thay đổi này mới chỉ kiểm tra bằng build và lint.
- **Chưa thử với backend và database thật.**
- **Chưa commit.** Bản chụp các file đã được git theo dõi trước refactor: `git stash create` → `687aa61`
  (không gồm file chưa theo dõi; git có thể tự dọn commit này sau một thời gian).
  Muốn giữ lâu: `git branch backup-truoc-refactor-web 687aa61`.

## Đã xong

0. (2026-12-02) Viết `QUY_CHUAN_FRONTEND.md`, cập nhật `README.md`; gỡ toàn bộ tính năng AI (xem `TINH_NANG_TUONG_LAI.md`); bỏ đọc khóa `userInfo` cũ ở `ForumPage`, `ModeratorAnnouncementsPage`; xóa `console.log` gỡ lỗi.
1. Xóa code không dùng.
2. `shared/api/httpClient.js`: trả đúng `{ result, data, data2nd, error }`, ném `ApiError`; tải tệp trả `{ blob, fileName }`.
3. Redux, AuthContext, LanguageContext → zustand (`authStore`, `languageStore`, `chatStore`, `invitationStore`).
4. Gộp 3 kết nối SignalR thành `shared/realtime/realtimeClient.js`.
5. Mỗi mục đích một thư viện: antd, lucide-react, @dnd-kit, dayjs, zustand (22 → 17 dependency).
6. Cấu trúc `app/`, `features/<module>/`, `shared/`; alias `@/`; thống nhất tên file, component, hàm API.
7. Hook dùng chung: `useApiQuery`, `useFileDownload`, `useExcelImport`, `useMajors`, `useSemesters`,
   `useSemesterSelection`, `useRealtimeEvent`, `useRealtimeStatus`.

## Cần làm tiếp (theo thứ tự)

### Lỗi và điểm cần xử lý

- [x] **Cookie HttpOnly:** đã chạy thử với API + database local ngày 2026-12-02 (4 vai trò, 48/52 kiểm tra tự động đạt;
      4 mục còn lại chỉ là cảnh báo console, xem dưới). Khi deploy: đặt `Auth__Cookie__SameSite`/`Secure`,
      `Cors__AllowedOrigins` đúng domain frontend; nếu frontend và API khác site, trình duyệt có thể chặn cookie bên thứ ba
      → nên đặt chung domain gốc.
- [ ] Dev: mỗi lần tải lại trang, SignalR in một lỗi `stopped during negotiation` do StrictMode chạy effect hai lần
      (kết nối lại thành công ngay). Không ảnh hưởng production.

- [ ] Chưa đối chiếu hết các endpoint còn lại trong `features/*/api` với controller backend.
- [x] Chạy thử với backend thật (2026-12-02): 33 route của 4 vai trò không có lỗi API 4xx/5xx; SignalR kết nối bằng cookie.
- [ ] Đối chiếu thay đổi backend: mentor chỉ gửi thông báo phạm vi `group` cho nhóm mình hướng dẫn (403);
      người được gán task phải là thành viên nhóm (400); API danh sách nhóm, đề tài, bài đăng yêu cầu đăng nhập.
      `expiresAt` khi tạo bài tuyển đã gửi đúng ISO.
- [ ] `UserEditModal.jsx` (khoảng dòng 146): `catch` ngoài chỉ xử lý lỗi form. Lỗi API đã được `catch` trong xử lý,
      nên chỉ cần rà lại cho gọn.
- [ ] Cảnh báo console khi chạy thử: `useForm is not connected` ở `/admin/users` và `/admin/skills`;
      thiếu prop `key` ở `/moderator/dashboard`. Lần chạy 2026-12-02 vẫn thấy `useForm` và thêm cảnh báo antd dùng prop cũ
      (`bordered`, `bodyStyle`, `destroyOnClose`) — xử lý trong đợt refactor UI.
- [ ] Cảnh báo `react-hooks/exhaustive-deps`: lệnh `eslint --fix` đã vô tình xóa các comment `eslint-disable`
      của rule này nên số cảnh báo hiển thị nhiều hơn. Rà từng chỗ; sửa dependency có thể đổi hành vi.
- [ ] Còn `console.error` trong các `catch` (chuyển sang `notifyError` hoặc `logger`). `localStorage` còn lại chỉ lưu
      tùy chọn giao diện (tab, nhóm gần nhất), chấp nhận được.
- [ ] File quá lớn chưa tách: `GroupDetailPage.jsx`, `ForumPage.jsx`, `useKanbanBoard.js`, `WorkspacePage.jsx`,
      `MembersPanel.jsx`, `TaskModal.jsx`, `translations.js` (nên tách theo feature).
- [ ] Nhiều trang vẫn gọi `xxxApi` và tự quản lý loading; chuyển dần sang `useApiQuery`.
      `MentorTopicsPage`, `MentorInvitationsPage`, `ReportsPage`, `TopicAddModal`, `TopicEditModal` chưa dùng
      `useMajors`/`useSemesters`.
- [ ] Ảnh không dùng trong `src/shared/assets`: `Teammy..png`, `Vector.png`, `background.png`, `desktop.png`,
      `phone.png` (chờ người dùng quyết định xóa).
- [ ] `xlsx@0.18.5` và `npm audit`: chưa rà cảnh báo bảo mật.

## Lưu ý cho người dùng

- Người đang đăng nhập sẽ phải đăng nhập lại một lần: phiên giờ là cookie `teammy_access` (HttpOnly); khóa `teammy-auth` chỉ còn `isAuthenticated`, `role`, `userInfo`.
- Lựa chọn ngôn ngữ lưu ở khóa mới `teammy-language`, nên trở về mặc định EN một lần.
