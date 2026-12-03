import { httpClient } from "@/shared/api/httpClient";

export const authApi = {
  login: ({ email, password }) =>
    httpClient.post("/auth/login", { email, password }, { skipAuthRedirect: true }),
  // Xóa cookie đăng nhập ở máy chủ. Không chuyển trang khi 401 vì đang đăng xuất.
  logout: () => httpClient.post("/auth/logout", null, { skipAuthRedirect: true }),
  logoutAll: () => httpClient.post("/auth/me/logout-all"),
  getMe: () => httpClient.get("/auth/me"),
  changePassword: (payload) => httpClient.put("/auth/me/password", payload, { skipAuthRedirect: true }),
};
