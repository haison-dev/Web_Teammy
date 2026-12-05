import { httpClient } from "@/shared/api/httpClient";

export const mentorApi = {
  // Danh sách mentor của học kỳ: { semesterId, mentors: [...] }. params: majorId, q, availableOnly.
  listDirectory: (params) => httpClient.get("/mentors", { params }),
};
