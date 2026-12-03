import { httpClient, toFileForm } from "@/shared/api/httpClient";

export const semesterApi = {
  list: () => httpClient.get("/semesters"),
  /** Học kỳ đang hoạt động kèm quy định (policy); ai cũng gọi được. */
  getActive: () => httpClient.get("/semesters/active"),
  getById: (semesterId) => httpClient.get(`/semesters/${semesterId}`),
  searchCandidates: (id, q) => httpClient.get(`/semesters/${id}/students/candidates`, { params: { q } }),
  enrollStudents: (id, payload) => httpClient.post(`/semesters/${id}/students`, payload),
  listStudents: (semesterId) => httpClient.get(`/semesters/${semesterId}/students`),
  downloadStudentsTemplate: (semesterId) => httpClient.download(`/semesters/${semesterId}/students/template`),
  importStudents: (semesterId, file) => httpClient.download(`/semesters/${semesterId}/students/import`, {
    method: "post", body: toFileForm(file),
  }),
  reissueTemporaryPassword: (semesterId, userId) =>
    httpClient.download(`/semesters/${semesterId}/students/${userId}/temp-password`, { method: "post" }),
  create: (payload) => httpClient.post("/semesters", payload),
  update: (semesterId, payload) => httpClient.put(`/semesters/${semesterId}`, payload),
  updateMentorLimit: (semesterId, maxGroupsPerMentor) =>
    httpClient.put(`/semesters/${semesterId}/policy/mentor-limit`, { maxGroupsPerMentor }),
  updatePolicy: (semesterId, payload) =>
    httpClient.put(`/semesters/${semesterId}/policy`, payload),
};
