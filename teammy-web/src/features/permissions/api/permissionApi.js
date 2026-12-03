import { httpClient } from "@/shared/api/httpClient";

export const permissionApi = {
  catalog: () => httpClient.get("/admin/permissions"),
  getRole: (role) => httpClient.get(`/admin/roles/${role}/permissions`),
  updateRole: (role, permissions) => httpClient.put(`/admin/roles/${role}/permissions`, { permissions }),
  resetRole: (role) => httpClient.post(`/admin/roles/${role}/permissions/reset`),
};
