import { httpClient } from "@/shared/api/httpClient";

export const deliverableApi = {
  // Yêu cầu nộp của học kỳ kèm trạng thái nộp của từng nhóm.
  listBySemester: (semesterId) => httpClient.get(`/semesters/${semesterId}/deliverables`),
  createRequirement: (milestoneId, body) => httpClient.post(`/schedule/milestones/${milestoneId}/deliverables`, body),
  updateRequirement: (requirementId, body) => httpClient.put(`/deliverables/${requirementId}`, body),
  removeRequirement: (requirementId) => httpClient.delete(`/deliverables/${requirementId}`),
  listByGroup: (groupId) => httpClient.get(`/groups/${groupId}/deliverables`),
  // formData: note, linkUrl và các tệp "files".
  submit: (groupId, requirementId, formData) => httpClient.post(`/groups/${groupId}/deliverables/${requirementId}/submissions`, formData),
  downloadFile: (groupId, fileId) => httpClient.download(`/groups/${groupId}/deliverables/files/${fileId}`),
};
