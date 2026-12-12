# Teammy (Frontend)

Nền tảng capstone dành cho sinh viên: ghép nhóm, tìm mentor, quản lý dự án và giao tiếp trong suốt quá trình thực hiện.
Hỗ trợ bốn vai trò: Student, Mentor, Moderator, Admin.

## Mục lục

- [Công nghệ](#công-nghệ)
- [Cài đặt và chạy](#cài-đặt-và-chạy)
- [Biến môi trường](#biến-môi-trường)
- [Đăng nhập](#đăng-nhập)
- [Trạng thái giao diện](#trạng-thái-giao-diện)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Triển khai](#triển-khai)

## Công nghệ

- React 18 + Vite
- Tailwind CSS (không dùng thư viện component), biểu tượng `lucide-react`, kéo thả `@dnd-kit`, ngày giờ `dayjs`
- Zustand (state dùng chung), React Router
- Axios, SignalR (realtime)
- SheetJS và jszip

## Cài đặt và chạy

```bash
npm install
npm run dev
```

Các lệnh khác:

```bash
npm run build     # build production
npm run preview   # xem thử bản build
npm run lint      # eslint
```

## Biến môi trường

Chép `.env.example` thành `.env.development` (chạy dev) hoặc đặt `VITE_API_URL` trong `.env.production`
(hoặc biến môi trường nơi deploy):

```bash
VITE_API_URL=http://localhost:5126/api/   # địa chỉ backend, gồm cả "/api/"
```

Nếu không đặt, trình duyệt gọi `/api/` trên cùng origin. Vite chuyển tiếp tới `VITE_PROXY_TARGET` (mặc định `http://localhost:5126`).

## Đăng nhập

Trang đăng nhập dùng **email và mật khẩu** của tài khoản do backend cấp. Phiên đăng nhập là cookie `HttpOnly`
do backend đặt; localStorage chỉ giữ thông tin người dùng (`teammy-auth`) và tùy chọn giao diện.

## Trạng thái giao diện

Các trang dùng AppShell, token màu Tailwind, PageHeader và hướng dẫn theo luồng. Mỗi vai trò có mục việc cần làm.
Điều phối viên có thể xử lý nhóm, ghi danh sinh viên và kiểm duyệt diễn đàn trên web.

## Cấu trúc thư mục

```
src/
  app/        # Khởi động, router (router/routes.jsx), layout và menu theo vai trò
  features/   # Mỗi module một thư mục: api/, store/, hooks/ (logic), components/, pages/, utils/
  shared/     # Code dùng chung: api (httpClient), feedback (notify/confirm), hooks (useFormState...), realtime, stores, utils
```

Quy tắc viết code xem [docs/QUY_CHUAN_FRONTEND.md](docs/QUY_CHUAN_FRONTEND.md).

## Triển khai

Ưu tiên triển khai frontend và API dưới cùng origin HTTPS để cookie phiên hoạt động ổn định. Reverse proxy cần
chuyển tiếp `/api`, WebSocket và long polling của `/groupChatHub` và `/notificationHub` tới API. Nếu frontend và API ở
hai origin khác nhau, đặt `VITE_API_URL` khi build và khai báo chính xác origin của frontend trong `Cors__AllowedOrigins__0`
của API. Nếu khác site và trình duyệt cho phép cookie bên thứ ba, đặt thêm `Auth__Cookie__SameSite=None` và
`Auth__Cookie__Secure=true`.
