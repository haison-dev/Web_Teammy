import { httpClient, toFileForm } from "@/shared/api/httpClient";

export const skillApi = {
  list: (params) => httpClient.get("/skills", { params }),
  create: (payload) => httpClient.post("/skills", payload),
  update: (token, payload) => httpClient.put(`/skills/${token}`, payload),
  remove: (token) => httpClient.delete(`/skills/${token}`),
  downloadTemplate: () => httpClient.download("/skills/template"),
  importFile: (file) => httpClient.post("/skills/import", toFileForm(file)),
};
