import { httpClient } from "@/shared/api/httpClient";

const baseUrl = (groupId) => `/groups/${groupId}/tracking/milestones`;

export const milestoneApi = {
  list: (groupId, params) => httpClient.get(baseUrl(groupId), { params }),
  create: (groupId, payload) => httpClient.post(baseUrl(groupId), payload),
  update: (groupId, milestoneId, payload) =>
    httpClient.put(`${baseUrl(groupId)}/${milestoneId}`, payload),
  remove: (groupId, milestoneId) => httpClient.delete(`${baseUrl(groupId)}/${milestoneId}`),

  assignBacklogItems: (groupId, milestoneId, backlogItemIds = []) =>
    httpClient.post(`${baseUrl(groupId)}/${milestoneId}/items`, { backlogItemIds }),
  removeBacklogItem: (groupId, milestoneId, backlogItemId) =>
    httpClient.delete(`${baseUrl(groupId)}/${milestoneId}/items/${backlogItemId}`),

  // Xử lý mốc quá hạn
  getOverdueActions: (groupId, milestoneId) =>
    httpClient.get(`${baseUrl(groupId)}/${milestoneId}/overdue-actions`),
  extend: (groupId, milestoneId, payload) =>
    httpClient.post(`${baseUrl(groupId)}/${milestoneId}/extend`, payload),
  moveItems: (groupId, milestoneId, payload) =>
    httpClient.post(`${baseUrl(groupId)}/${milestoneId}/move-tasks`, payload),

  getTimeline: (groupId, startDate, endDate) =>
    httpClient.get(`/groups/${groupId}/tracking/timeline`, { params: { startDate, endDate } }),
};
