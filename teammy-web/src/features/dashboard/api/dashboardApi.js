import { httpClient } from "@/shared/api/httpClient";

export const dashboardApi = {
  getAdminStats: (params) => httpClient.get("/dashboard", { params }),
  getModeratorStats: (params) => httpClient.get("/dashboard/moderator", { params }),
};
