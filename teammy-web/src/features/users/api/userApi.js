import { httpClient, toFileForm } from "@/shared/api/httpClient";

export const userApi = {
  list: (params) => httpClient.get("/users", { params }),
  listPositions: (majorId) => httpClient.get("/users/positions", { params: { majorId } }),

  // Dành cho quản trị viên
  adminList: (params) => httpClient.get("/users/admin", { params }),
  adminGetById: (userId) => httpClient.get(`/users/admin/${userId}`),
  adminCreate: (payload) => httpClient.post("/users/admin", payload),
  adminUpdate: (userId, payload) => httpClient.put(`/users/admin/${userId}`, payload),
  adminBan: (userId) => httpClient.delete(`/users/admin/${userId}`),
  adminLogoutAll: (userId) => httpClient.post(`/auth/users/${userId}/logout-all`),
  getMajorStats: (params) => httpClient.get("/users/admin/major-stats", { params }),

  // Import người dùng
  validateImport: (rows) => httpClient.post("/users/import/validate", { rows }),
  importFile: (file) => httpClient.post("/users/import", toFileForm(file)),
  downloadTemplate: () => httpClient.download("/users/import/template"),
};
