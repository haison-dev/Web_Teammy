import { httpClient, toFileForm } from "@/shared/api/httpClient";

export const moderationKeys = {
  reports: ["moderation", "reports"],
  sanctions: (id) => ["moderation", "sanctions", id],
  terms: ["moderation", "terms"],
};

export const moderationApi = {
  removalReason: (id) => httpClient.get(`/moderation/posts/${id}/removal`),
  submit: (id, reason) => httpClient.post(`/moderation/posts/${id}/reports`, { reason }),
  list: (params) => httpClient.get("/moderation/reports", { params }),
  resolve: (id, body) => httpClient.post(`/moderation/reports/${id}/resolve`, body),
  terms: () => httpClient.get("/moderation/terms"),
  saveTerm: (id, body) => id ? httpClient.put(`/moderation/terms/${id}`, body) : httpClient.post("/moderation/terms", body),
  importTerms: (file) => httpClient.post("/moderation/terms/import", toFileForm(file)),
  sanctions: (userId) => httpClient.get(`/moderation/users/${userId}/sanctions`),
  revoke: (id, reason) => httpClient.post(`/moderation/sanctions/${id}/revoke`, { reason }),
};
