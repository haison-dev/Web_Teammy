import { httpClient } from "@/shared/api/httpClient";

export const dashboardApi = {
  getAdminStats: () => httpClient.get("/dashboard/system"),
  getModeratorStats: (params) => httpClient.get("/dashboard/moderator", { params }),
};
