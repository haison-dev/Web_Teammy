// Địa chỉ backend, gồm cả "/api/". Đặt VITE_API_URL trong .env.development hoặc .env.production để ghi đè.
// Chạy dev mặc định trỏ vào API local; bản build giữ server đang chạy cho tới khi được cấu hình.
export const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? "http://localhost:5126/api/"
    : "https://api.vps-sep490.io.vn/api/");

// Gốc của server (bỏ "/api/") để nối đường dẫn SignalR hub.
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");
