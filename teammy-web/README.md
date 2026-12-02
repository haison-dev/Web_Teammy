# Teammy (Frontend)

Nền tảng capstone dành cho sinh viên: ghép nhóm, tìm mentor, quản lý dự án và giao tiếp trong suốt quá trình thực hiện.
Hỗ trợ bốn vai trò: Student, Mentor, Moderator, Admin.

## Công nghệ

- React 18 + Vite
- Tailwind CSS (không dùng thư viện component), biểu tượng `lucide-react`, kéo thả `@dnd-kit`, ngày giờ `dayjs`
- Zustand (state dùng chung), React Router
- Axios, SignalR (realtime)
- Recharts, xlsx, jszip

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

Nếu không đặt, chạy dev trỏ vào `http://localhost:5126/api/`.

## Đăng nhập

Trang đăng nhập dùng **email và mật khẩu** của tài khoản do backend cấp. Phiên đăng nhập là cookie `HttpOnly`
do backend đặt; localStorage chỉ giữ thông tin người dùng (`teammy-auth`) và ngôn ngữ (`teammy-language`).

## Trạng thái giao diện

Giao diện cũ (Ant Design) đã được gỡ bỏ, logic đã tách sang hook. Các trang hiện là trang tạm (`PagePlaceholder`)
liệt kê dữ liệu và hành động mà hook của trang cung cấp; đăng nhập, điều hướng theo vai trò, nhắn tin và form hoàn
thiện hồ sơ vẫn dùng được. Kế hoạch dựng lại giao diện xem [docs/KE_HOACH_REFACTOR_UI.md](docs/KE_HOACH_REFACTOR_UI.md).

## Cấu trúc thư mục

```
src/
  app/        # Khởi động, router (router/routes.jsx), layout và menu theo vai trò
  features/   # Mỗi module một thư mục: api/, store/, hooks/ (logic), components/, pages/, utils/
  shared/     # Code dùng chung: api (httpClient), feedback (notify/confirm), hooks (useFormState...), i18n, realtime, stores, utils
```

Quy tắc viết code xem [docs/QUY_CHUAN_FRONTEND.md](docs/QUY_CHUAN_FRONTEND.md).
Việc còn dang dở xem [docs/VIEC_CON_LAI.md](docs/VIEC_CON_LAI.md).

## Triển khai

Có thể deploy lên Vercel (xem `vercel.json`) hoặc nền tảng tĩnh tương thích.
