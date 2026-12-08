import { httpClient } from "@/shared/api/httpClient";

const baseUrl = (groupId) => `/groups/${groupId}/board`;

export const boardApi = {
  get: (groupId, params) => httpClient.get(baseUrl(groupId), { params }),

  // Cột
  createColumn: (groupId, payload) => httpClient.post(`${baseUrl(groupId)}/columns`, payload),
  updateColumn: (groupId, columnId, payload) =>
    httpClient.put(`${baseUrl(groupId)}/columns/${columnId}`, payload),
  removeColumn: (groupId, columnId) =>
    httpClient.delete(`${baseUrl(groupId)}/columns/${columnId}`),

  // Công việc
  createTask: (groupId, payload) => httpClient.post(`${baseUrl(groupId)}/tasks`, payload),
  updateTask: (groupId, taskId, payload) =>
    httpClient.put(`${baseUrl(groupId)}/tasks/${taskId}`, payload),
  removeTask: (groupId, taskId) => httpClient.delete(`${baseUrl(groupId)}/tasks/${taskId}`),
  moveTask: (groupId, taskId, { columnId, prevTaskId, nextTaskId }) =>
    httpClient.post(`${baseUrl(groupId)}/tasks/${taskId}/move`, {
      columnId,
      // Chỉ gửi id lân cận khi có giá trị.
      ...(prevTaskId && { prevTaskId }),
      ...(nextTaskId && { nextTaskId }),
    }),
  replaceTaskAssignees: (groupId, taskId, payload) =>
    httpClient.put(`${baseUrl(groupId)}/tasks/${taskId}/assignees`, payload),

  unlinkBacklog: (groupId, taskId, backlogItemId) =>
    httpClient.delete(`${baseUrl(groupId)}/tasks/${taskId}/backlog/${backlogItemId}`),

  // Bình luận
  listTaskComments: (groupId, taskId) =>
    httpClient.get(`${baseUrl(groupId)}/tasks/${taskId}/comments`),
  createTaskComment: (groupId, taskId, payload) =>
    httpClient.post(`${baseUrl(groupId)}/tasks/${taskId}/comments`, payload),
  updateTaskComment: (groupId, commentId, payload) =>
    httpClient.put(`${baseUrl(groupId)}/comments/${commentId}`, payload),
  removeTaskComment: (groupId, commentId) =>
    httpClient.delete(`${baseUrl(groupId)}/comments/${commentId}`),

  // Tệp đính kèm
  listFiles: (groupId) => httpClient.get(`${baseUrl(groupId)}/files`),
  listTaskFiles: (groupId, taskId) =>
    httpClient.get(`${baseUrl(groupId)}/tasks/${taskId}/files`),
  uploadFile: (groupId, formData) => httpClient.post(`${baseUrl(groupId)}/files/upload`, formData),
  removeFile: (groupId, fileId) => httpClient.delete(`${baseUrl(groupId)}/files/${fileId}`),
};
