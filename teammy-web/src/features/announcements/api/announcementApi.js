import { httpClient } from "@/shared/api/httpClient";

export const announcementApi = {
  create: (payload) => httpClient.post("/announcements", payload),
  getPlanningOverview: (params) =>
    httpClient.get("/announcements/planning-overview", { params }),
};
