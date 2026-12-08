import { httpClient } from "@/shared/api/httpClient";

export const meetingApi = {
  // Lịch rảnh và lịch hẹn của mentor trong tuần bắt đầu từ weekStart (ISO UTC).
  getSchedule: (mentorId, weekStart) => httpClient.get(`/mentors/${mentorId}/schedule`, { params: { weekStart } }),
  // Lịch hẹn sắp tới của người dùng (không phụ thuộc tuần đang xem).
  listUpcoming: () => httpClient.get("/meetings/upcoming"),
  // Mentor lưu toàn bộ giờ rảnh của một tuần: { weekStart, slots: [ISO UTC] }.
  saveAvailability: (body) => httpClient.put("/mentors/me/availability", body),
  // Chép giờ rảnh của tuần weekStart sang { weeks } tuần sau; trả { count } giờ đã thêm.
  repeatAvailability: (body) => httpClient.post("/mentors/me/availability/repeat", body),
  create: (groupId, body) => httpClient.post(`/groups/${groupId}/meetings`, body),
  update: (id, body) => httpClient.put(`/meetings/${id}`, body),
  reschedule: (id, startUtc, rowVersion) => httpClient.post(`/meetings/${id}/reschedule`, { startUtc, rowVersion }),
  confirm: (id, rowVersion) => httpClient.post(`/meetings/${id}/confirm`, { rowVersion }),
  reject: (id, rowVersion) => httpClient.post(`/meetings/${id}/reject`, { rowVersion }),
  cancel: (id, rowVersion) => httpClient.post(`/meetings/${id}/cancel`, { rowVersion }),
};
