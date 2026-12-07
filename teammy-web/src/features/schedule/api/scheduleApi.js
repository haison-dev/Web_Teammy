import { httpClient, toFileForm } from "@/shared/api/httpClient";

export const scheduleApi = {
  // Mốc của học kỳ (mặc định học kỳ đang chạy) và các buổi liên quan tới người dùng.
  mine: (semesterId) => httpClient.get("/schedule/me", { params: { semesterId: semesterId || undefined } }),
  // Toàn bộ lịch của học kỳ (người quản lý lịch, admin chỉ đọc).
  getBySemester: (semesterId) => httpClient.get(`/semesters/${semesterId}/schedule`),
  listGroups: (semesterId) => httpClient.get(`/semesters/${semesterId}/schedule/groups`),
  createMilestone: (semesterId, body) => httpClient.post(`/semesters/${semesterId}/schedule/milestones`, body),
  updateMilestone: (id, body) => httpClient.put(`/schedule/milestones/${id}`, body),
  removeMilestone: (id) => httpClient.delete(`/schedule/milestones/${id}`),
  // Trả { sessionId, warnings }: warnings là cảnh báo không chặn.
  createSession: (milestoneId, body) => httpClient.post(`/schedule/milestones/${milestoneId}/sessions`, body),
  updateSession: (id, body) => httpClient.put(`/schedule/sessions/${id}`, body),
  removeSession: (id) => httpClient.delete(`/schedule/sessions/${id}`),
  downloadTemplate: () => httpClient.download("/schedule/sessions/template"),
  // Trả { count, warnings }.
  importFile: (milestoneId, file) => httpClient.post(`/schedule/milestones/${milestoneId}/sessions/import`, toFileForm(file)),
};
