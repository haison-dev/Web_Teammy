import { httpClient } from "@/shared/api/httpClient";

export const semesterApi = {
  list: () => httpClient.get("/semesters"),
  /** Học kỳ đang hoạt động kèm quy định (policy); ai cũng gọi được. */
  getActive: () => httpClient.get("/semesters/active"),
  getById: (semesterId) => httpClient.get(`/semesters/${semesterId}`),
  create: (payload) => httpClient.post("/semesters", payload),
  update: (semesterId, payload) => httpClient.put(`/semesters/${semesterId}`, payload),
  updatePolicy: (semesterId, payload) =>
    httpClient.put(`/semesters/${semesterId}/policy`, payload),
};
