# Việc còn lại của teammy-web (cập nhật 2026-12-02)

## Trạng thái hiện tại

- Đã commit trên `son/module-1.0`. Giao diện Ant Design đã gỡ; logic nằm trong hook; các trang là `PagePlaceholder`.
  Dựng lại giao diện theo `docs/KE_HOACH_REFACTOR_UI.md`.
- `npm run build`: chạy được. `npx eslint src --quiet`: 0 lỗi; còn 6 cảnh báo `react-hooks/exhaustive-deps`.
- Các hook dành cho modal và tab con (xem cột phải trong bảng của `KE_HOACH_REFACTOR_UI.md`) chưa được gọi ở đâu,
  mới qua lint và build. **Chưa chạy thử với backend sau đợt gỡ antd.**

## Lỗi đã sửa trong đợt gỡ antd

- Chat không gửi được tin nhắn: đợt refactor 2026-12-01 làm mất lời gọi `chatApi.sendMessage`/`sendGroupMessage`.
- Tải lên/xóa tệp của task truyền thừa `taskId` vào `boardApi.uploadFile`/`removeFile` nên gửi sai dữ liệu.
- Trang khám phá đề tài không tải trạng thái nhóm khi mở trang, nên trạng thái chờ duyệt hiển thị sai.
- Bộ đếm dòng hợp lệ/cảnh báo/lỗi khi xem trước import người dùng luôn ra 0 ở tiếng Việt.
- Thông báo thiếu thông tin khi ứng tuyển không hiện (gọi `notification.error` với chuỗi).
- Bỏ `EditProfileModal` không còn chỗ nào mở (regex tách kỹ năng của nó còn tách nhầm theo chữ "n").

## Cần làm tiếp

- [ ] Dựng giao diện mới (`KE_HOACH_REFACTOR_UI.md`), thử từng luồng với backend.
- [ ] Đối chiếu thay đổi backend: mentor chỉ gửi thông báo phạm vi `group` cho nhóm mình hướng dẫn (403);
      người được gán task phải là thành viên nhóm (400); API danh sách nhóm, đề tài, bài đăng yêu cầu đăng nhập.
- [ ] Chưa đối chiếu hết các endpoint trong `features/*/api` với controller backend.
- [ ] Dev: mỗi lần tải lại trang, SignalR in một lỗi `stopped during negotiation` do StrictMode chạy effect hai lần
      (kết nối lại thành công ngay). Không ảnh hưởng production.
- [ ] 6 cảnh báo `exhaustive-deps` còn lại (chủ yếu trong `useKanbanBoard`, `useMyGroups`): rà từng chỗ, sửa dependency
      có thể đổi hành vi.
- [ ] `useMyGroups.js` còn `console.error`; chuyển sang `logger`.
- [ ] File lớn: `useKanbanBoard.js` (khoảng 1.100 dòng), `translations.js` (khoảng 2.900 dòng, nên tách theo feature).
- [ ] Nhiều hook vẫn tự gọi `xxxApi` và quản lý loading; chuyển dần sang `useApiQuery`.
- [ ] Ảnh trong `src/shared/assets` hiện không còn file nào dùng (kể cả `banner.png` của trang chủ cũ): giữ cho thiết kế
      mới hoặc xóa.
- [ ] `recharts` chưa được dùng sau khi gỡ giao diện cũ; giữ nếu dashboard mới có biểu đồ.
- [ ] `xlsx@0.18.5` và `npm audit`: chưa rà cảnh báo bảo mật.
- [ ] Khi deploy: đặt `Auth__Cookie__SameSite`/`Secure`, `Cors__AllowedOrigins` đúng domain frontend; frontend và API
      khác site thì trình duyệt có thể chặn cookie bên thứ ba → nên đặt chung domain gốc.

## Lưu ý cho người dùng

- Người đang đăng nhập sẽ phải đăng nhập lại một lần: phiên là cookie `teammy_access` (HttpOnly); khóa `teammy-auth`
  chỉ còn `isAuthenticated`, `role`, `userInfo`.
- Lựa chọn ngôn ngữ lưu ở khóa `teammy-language`, nên trở về mặc định EN một lần.
