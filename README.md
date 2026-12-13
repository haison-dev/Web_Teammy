<p align="center">
  <img src="teammy-web/public/teammy-logo.png" alt="Teammy" height="64">
</p>

<p align="center">
  <b>Từ lập nhóm đến bảo vệ đồ án, trên cùng một nền tảng.</b><br>
  Nền tảng hỗ trợ sinh viên làm đồ án capstone theo nhóm, cùng mentor và nhà trường, suốt một học kỳ.
</p>

<p align="center">
  <img src=".github/images/home.png" alt="Trang chủ Teammy" width="900">
</p>

## Giới thiệu

Teammy gom toàn bộ hành trình đồ án capstone vào một nơi:

1. **Lập nhóm:** sinh viên tạo nhóm, đăng bài tuyển thành viên hoặc ứng tuyển, được gợi ý đồng đội theo kỹ năng.
2. **Chọn đề tài và mentor:** chọn đề tài từ kho đề tài của học kỳ, mời mentor hướng dẫn.
3. **Làm đồ án:** quản lý công việc bằng backlog, bảng kanban, cột mốc, lịch; trao đổi qua chat realtime.
4. **Theo dõi và đánh giá:** mentor theo dõi tiến độ, hẹn lịch gặp, duyệt sản phẩm nộp theo mốc; nhóm đi qua các buổi
   review và bảo vệ theo lịch đồ án.

Hệ thống có bốn vai trò: **sinh viên**, **mentor**, **điều phối viên** (moderator) và **quản trị viên** (admin).

## Hình ảnh

| Việc cần làm của sinh viên | Bảng công việc của nhóm |
| :---: | :---: |
| <img src=".github/images/student-today.png" alt="Việc cần làm" width="440"> | <img src=".github/images/workspace-kanban.png" alt="Bảng kanban" width="440"> |
| **Kho đề tài của học kỳ** | **Bảng điều khiển của mentor** |
| <img src=".github/images/topics.png" alt="Kho đề tài" width="440"> | <img src=".github/images/mentor-dashboard.png" alt="Bảng điều khiển mentor" width="440"> |
| **Bảng điều khiển của điều phối viên** | |
| <img src=".github/images/moderator-dashboard.png" alt="Bảng điều khiển điều phối viên" width="440"> | |

## Công nghệ

| Thư mục | Vai trò | Công nghệ |
| --- | --- | --- |
| [`teammy-api/`](teammy-api/README.md) | REST API và realtime | .NET 8, ASP.NET Core, EF Core 8, SQL Server, SignalR, JWT (cookie `HttpOnly`) |
| `teammy-web/` | Web cho cả bốn vai trò | React 18, Vite, Tailwind CSS 4, TanStack Query, Zustand, React Router 7 |

Backend theo Clean Architecture (Api → Application → Domain, Infrastructure). Quy tắc kiến trúc được kiểm tự động
bằng test kiến trúc (backend) và ESLint (frontend).

## Chạy thử

1. **Backend:** làm theo [teammy-api/README.md](teammy-api/README.md). API chạy ở <http://localhost:5126>, Swagger ở
   `/swagger`. Ở môi trường Development, backend tự tạo dữ liệu mẫu (học kỳ, đề tài, mentor, sinh viên).
2. **Frontend:**

   ```bash
   cd teammy-web
   npm install
   npm run dev
   ```

   Mở <http://localhost:5173>. Vite chuyển tiếp `/api` tới backend local.
