import { httpClient } from "@/shared/api/httpClient";

export const announcementApi = {
  list: () => httpClient.get("/announcements"),
  previewRecipients: (params) => httpClient.get("/announcements/recipients-preview", { params }),
  create: (payload) => httpClient.post("/announcements", payload),
  getPlanningOverview: (params) =>
    httpClient.get("/announcements/planning-overview", { params }),
};
