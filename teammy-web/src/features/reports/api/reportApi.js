import { httpClient } from "@/shared/api/httpClient";

export const reportApi = {
  getOptions: (params) => httpClient.get("/reports/options", { params }),
  exportFile: (payload) =>
    httpClient.download("/reports/export", { method: "post", body: payload }),
  listActivityLogs: (params) => httpClient.get("/admin/activity-logs", { params }),
};
