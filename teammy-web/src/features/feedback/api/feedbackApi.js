import { httpClient } from "@/shared/api/httpClient";

const baseUrl = (groupId) => `/groups/${groupId}/feedback`;

export const feedbackApi = {
  list: (groupId, params) => httpClient.get(baseUrl(groupId), { params }),
  create: (groupId, payload) => httpClient.post(baseUrl(groupId), payload),
  update: (groupId, feedbackId, payload) =>
    httpClient.put(`${baseUrl(groupId)}/${feedbackId}`, payload),
  updateStatus: (groupId, feedbackId, payload) =>
    httpClient.post(`${baseUrl(groupId)}/${feedbackId}/status`, payload),
  remove: (groupId, feedbackId) => httpClient.delete(`${baseUrl(groupId)}/${feedbackId}`),
};
