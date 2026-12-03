// Địa chỉ backend, gồm cả "/api/". Mặc định gọi cùng gốc với frontend ("/api/"):
// - dev: Vite proxy chuyển tiếp sang backend (vite.config.js, VITE_PROXY_TARGET);
// - production: server phục vụ web (vd. nginx) phải chuyển tiếp "/api" cùng hai hub "/groupChatHub", "/notificationHub" sang backend.
// Muốn gọi thẳng một backend khác thì đặt VITE_API_URL (vd. trong .env.production) khi build.
export const API_BASE_URL = import.meta.env.VITE_API_URL || "/api/";

// Gốc của server (bỏ "/api/") để nối đường dẫn SignalR hub; rỗng khi dùng đường dẫn tương đối.
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");
