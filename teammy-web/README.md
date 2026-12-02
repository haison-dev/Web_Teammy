# Teammy (Frontend)

Nền tảng capstone dành cho sinh viên: ghép nhóm, tìm mentor, quản lý dự án và giao tiếp trong suốt quá trình thực hiện.
Hỗ trợ bốn vai trò: Student, Mentor, Moderator, Admin.

## Công nghệ

- React 18 + Vite
- Tailwind CSS + Ant Design, biểu tượng `lucide-react`, kéo thả `@dnd-kit`, ngày giờ `dayjs`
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

Trang đăng nhập dùng **email và mật khẩu** của tài khoản do backend cấp. Phiên được lưu ở khóa `teammy-auth`
trong localStorage, ngôn ngữ ở khóa `teammy-language`.

## Cấu trúc thư mục

```
src/
  app/        # Khởi động, router (router/routes.jsx), layout và menu theo vai trò
  features/   # Mỗi module một thư mục: api/, store/, hooks/, components/, pages/, utils/
  shared/     # Code dùng chung: api (httpClient), components, hooks, i18n, realtime, stores, utils
```

Quy tắc viết code xem [docs/QUY_CHUAN_FRONTEND.md](docs/QUY_CHUAN_FRONTEND.md).
Việc còn dang dở xem [docs/VIEC_CON_LAI.md](docs/VIEC_CON_LAI.md).

## Triển khai

Có thể deploy lên Vercel (xem `vercel.json`) hoặc nền tảng tĩnh tương thích.
