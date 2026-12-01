import { httpClient } from "@/shared/api/httpClient";

export const semesterApi = {
  list: () => httpClient.get("/semesters"),
  getById: (semesterId) => httpClient.get(`/semesters/${semesterId}`),
  create: (payload) => httpClient.post("/semesters", payload),
  update: (semesterId, payload) => httpClient.put(`/semesters/${semesterId}`, payload),
  updatePolicy: (semesterId, payload) =>
    httpClient.put(`/semesters/${semesterId}/policy`, payload),
};
