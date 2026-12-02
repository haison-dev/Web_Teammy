import { httpClient, toFileForm } from "@/shared/api/httpClient";

export const majorApi = {
  list: (params) => httpClient.get("/majors", { params }),
  create: (payload) => httpClient.post("/majors", payload),
  update: (majorId, payload) => httpClient.put(`/majors/${majorId}`, payload),
  remove: (majorId) => httpClient.delete(`/majors/${majorId}`),
  downloadTemplate: () => httpClient.download("/majors/template"),
  importFile: (file) => httpClient.post("/majors/import", toFileForm(file)),
};
