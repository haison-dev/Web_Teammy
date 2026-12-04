import { httpClient, toFileForm } from "@/shared/api/httpClient";

export const topicApi = {
  list: (params) => httpClient.get("/topics", { params }),
  // Đề tài đang mở mà mentor hiện tại phụ trách.
  listOwnedOpen: () => httpClient.get("/topics", { params: { ownedBy: "me", status: "open" } }),
  // Mọi đề tài mentor hiện tại phụ trách, kể cả đề tài đã có nhóm nhận.
  listOwned: () => httpClient.get("/topics", { params: { ownedBy: "me" } }),
  getById: (topicId) => httpClient.get(`/topics/${topicId}`),
  create: (payload) => httpClient.post("/topics", payload),
  update: (topicId, payload) => httpClient.put(`/topics/${topicId}`, payload),
  remove: (topicId) => httpClient.delete(`/topics/${topicId}`),
  validateImport: (rows) => httpClient.post("/topics/import/validate", { rows }),
  importFile: (file) => httpClient.post("/topics/import", toFileForm(file)),
  downloadTemplate: () => httpClient.download("/topics/template"),
};
