import { httpClient, toFileForm } from "@/shared/api/httpClient";

export const positionApi = {
  list: (params) => httpClient.get("/positions", { params }),
  create: (payload) => httpClient.post("/positions", payload),
  update: (positionId, payload) => httpClient.put(`/positions/${positionId}`, payload),
  remove: (positionId) => httpClient.delete(`/positions/${positionId}`),
  downloadTemplate: () => httpClient.download("/positions/template"),
  importFile: (file) => httpClient.post("/positions/import", toFileForm(file)),
};
