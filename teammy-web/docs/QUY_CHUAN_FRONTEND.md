# Quy chuẩn frontend TEAMMY

Tài liệu này áp dụng cho mọi thay đổi trong `teammy-web`. Tính năng mới phải viết theo đúng các quy chuẩn dưới đây.
Khi sửa code cũ chưa đúng quy chuẩn, hãy chỉnh phần đang sửa cho đúng. Quy chuẩn phía server xem
`teammy-api/docs/QUY_CHUAN_BACKEND.md`.

## 1. Chiều phụ thuộc

```
app ──► features ──► shared
```

- `shared` không import `features` hay `app`.
- `features` không import `app`.
- Một feature chỉ import feature khác khi thật cần, qua file công khai (api, store, hook), không import sâu vào `pages`.

## 2. Cấu trúc thư mục

```
src/
  app/                    # App.jsx, router/routes.jsx, layouts (menu theo vai trò: roleMenus.jsx)
  features/<module>/
    api/                  # xxxApi.js
    store/                # xxxStore.js (nếu cần)
    hooks/                # useXxx.js — toàn bộ logic của trang, modal, tab
    components/           # component riêng của feature (chỉ hiển thị)
    pages/                # màn hình, hậu tố Page
    utils/                # xxxUtils.js
  shared/                 # api, components, hooks, i18n, realtime, stores, utils, config, constants
```

Chỉ tạo thư mục con khi có file bên trong.

## 3. Import

- Cùng thư mục: dùng `./`.
- Còn lại: dùng alias `@/` (ví dụ `@/shared/utils/notifyError`). Không dùng `../../..`.

## 4. Đặt tên

| Loại             | Quy tắc                                                      |
| ---------------- | ------------------------------------------------------------ |
| Thư mục feature  | viết thường (`groups`, `topics`)                             |
| Component        | `PascalCase.jsx`, `export default` trùng tên file            |
| Trang            | `PascalCase` + hậu tố `Page` (`ForumPage.jsx`)               |
| Hook             | `useXxx.js`, dùng named export                               |
| API              | `xxxApi.js`, export `xxxApi`                                 |
| Store            | `xxxStore.js`, export `useXxxStore`                          |
| Util             | `xxxUtils.js`                                                |

Tên hàm trong `xxxApi`: `list`, `getById`, `create`, `update`, `remove`, `downloadTemplate`, `importFile`.
Hành động riêng của module đặt tên theo động từ nghiệp vụ (`approve`, `leave`...).

## 5. Gọi API

- Mọi lời gọi đi qua `shared/api/httpClient.js`, trả về `{ result, data, data2nd, error }` và ném `ApiError` khi lỗi.
- Tải tệp trả về `{ blob, fileName }`; dùng hook `useFileDownload`. Import Excel dùng `useExcelImport`.
- Component không gọi axios trực tiếp, chỉ gọi `xxxApi`.
- Thành công dựa vào `result`, không đoán theo shape của `data`.
- Tải dữ liệu để hiển thị: ưu tiên `useApiQuery`. Danh sách ngành, học kỳ: `useMajors`, `useSemesters`,
  `useSemesterSelection`.

## 6. Xử lý lỗi

- Dùng `getErrorMessage(error, fallback)` hoặc `notifyError(error, fallback)`; không đọc `error.response`.
- Không để `catch` im lặng sau thao tác ghi (tạo, sửa, xóa); phải báo lỗi cho người dùng.
- Không dùng `console.*` trong code chạy thật. Cần log gỡ lỗi thì dùng `shared/utils/logger.js`.

## 7. State

- Dùng chung nhiều màn hình → zustand, đọc bằng selector: `useAuthStore((s) => s.userInfo)`.
- Chỉ một màn hình dùng → state cục bộ hoặc hook.
- Access token nằm trong cookie `HttpOnly` do backend đặt: frontend không đọc, không lưu token và không gắn header
  `Authorization`. `httpClient` và SignalR luôn gửi cookie (`withCredentials`); `httpClient` tự thêm header
  `X-Requested-With` để backend chặn CSRF. Trạng thái đăng nhập chỉ là `useAuthStore.isAuthenticated`.
- Thông tin người dùng luôn lấy từ `useAuthStore`. Không đọc trực tiếp `localStorage` cho dữ liệu đăng nhập;
  `localStorage` chỉ dành cho tùy chọn giao diện (tab đang mở, nhóm gần nhất) hoặc qua `persist` của zustand.
- Realtime: dùng `shared/realtime/realtimeClient.js` với `useRealtimeEvent` và `useRealtimeStatus`;
  không tự tạo kết nối SignalR mới.

## 8. Giao diện, logic và bản dịch

- Giao diện viết bằng **Tailwind thuần**, không dùng thư viện component (antd, MUI...). Mỗi mục đích còn lại một
  thư viện: lucide-react (biểu tượng), @dnd-kit (kéo thả), dayjs (ngày giờ), recharts (biểu đồ).
- **Logic nằm trong hook, component chỉ hiển thị.** Mỗi trang có một hook `use<Tên trang>` (ví dụ `ForumPage` ↔
  `useForum`) giữ state, gọi API, kiểm tra dữ liệu và trả ra dữ liệu cùng hành động. Modal hoặc tab có logic riêng
  thì có hook riêng (`useTopicForm`, `useBacklog`...). Component không gọi `xxxApi`, không tự kiểm tra form.
- Thông báo và xác nhận: `notify.success/error/info/warning(message, description?)`, `await confirm({...})`,
  `showDialog({...})` trong `shared/feedback/feedbackStore.js`. `FeedbackHost` hiển thị chúng; đổi thiết kế thì sửa
  `FeedbackHost`, không sửa hook.
- Form: `useFormState({ initialValues, rules })` trong `shared/hooks/useFormState.js`. Gắn vào input bằng
  `form.bind("tên")`, lỗi đọc ở `form.errors`, gửi bằng `await form.validateFields()`. Lỗi từ backend gắn vào ô bằng
  `form.setErrors({ tên: "..." })`. Ngày trong form dạng chuỗi `"YYYY-MM-DD"` (khớp `<input type="date">`).
- Import Excel: `useExcelImport` trả `inputProps` để gắn vào `<input type="file">`.
- Chuỗi hiển thị lấy qua `useTranslation`, khai báo trong `shared/i18n/translations.js`, thêm đủ cả hai ngôn ngữ.

## 9. Comment

Viết bằng tiếng Việt, ngắn, giải thích **vì sao** thay vì lặp lại code.

### Encoding

- Mọi file mã nguồn và tài liệu lưu dạng **UTF-8 có BOM**, xuống dòng **CRLF**.
- Khi sửa file, giữ nguyên BOM và CRLF. Không lưu lại thành UTF-8 không BOM, không đổi sang LF,
  không để một file lẫn cả CRLF và LF.
- Công cụ hoặc script ghi file phải chỉ rõ UTF-8 có BOM và CRLF, không dựa vào mặc định của công cụ.
- Ngoại lệ: `.env`, `.env.*` và `*.sh` lưu UTF-8 **không BOM**, xuống dòng **LF**. BOM làm sai tên biến đầu tiên
  trong `.env` (Vite đọc ra `undefined`) và làm hỏng dòng `#!` của shell script; CRLF làm bash báo lỗi `$'\r'`.
- Ngoại lệ: `*.json` (gồm `package.json`) lưu UTF-8 **không BOM**. Công cụ JS như `enhanced-resolve` (Tailwind dùng
  để đọc `package.json`) không bỏ qua BOM và báo `Unexpected token '﻿'`, làm Vite không chạy được.
- `.editorconfig` đã khai báo sẵn các quy tắc này.

## 10. Thứ tự thêm tính năng mới

`api` → `utils` → `store` (nếu cần) → `hooks` → `components` → `pages` → route (`app/router/routes.jsx`)
và menu (`app/layouts/roleMenus.jsx`) → bản dịch (`shared/i18n/translations.js`).

## 11. Kiểm tra trước khi commit

```bash
npm run build
npx eslint src --quiet
```

Cả hai phải sạch lỗi. File đã sửa vẫn là UTF-8 có BOM, xuống dòng CRLF (mục 9). Với thay đổi ảnh hưởng luồng người dùng, chạy thử trên trình duyệt với backend.
