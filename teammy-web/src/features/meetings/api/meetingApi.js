import { httpClient } from "@/shared/api/httpClient";

export const meetingApi = {
  // Lịch rảnh và lịch hẹn của mentor trong tuần bắt đầu từ weekStart (ISO UTC).
  getSchedule: (mentorId, weekStart) => httpClient.get(`/mentors/${mentorId}/schedule`, { params: { weekStart } }),
  // Lịch hẹn sắp tới của người dùng (không phụ thuộc tuần đang xem).
  listUpcoming: () => httpClient.get("/meetings/upcoming"),
  // Mentor lưu toàn bộ giờ rảnh của một tuần: { weekStart, slots: [ISO UTC] }.
  saveAvailability: (body) => httpClient.put("/mentors/me/availability", body),
  create: (groupId, body) => httpClient.post(`/groups/${groupId}/meetings`, body),
  update: (id, body) => httpClient.put(`/meetings/${id}`, body),
  confirm: (id) => httpClient.post(`/meetings/${id}/confirm`),
  reject: (id) => httpClient.post(`/meetings/${id}/reject`),
  cancel: (id) => httpClient.post(`/meetings/${id}/cancel`),
};
