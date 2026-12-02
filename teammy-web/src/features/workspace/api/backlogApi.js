import { httpClient } from "@/shared/api/httpClient";

const baseUrl = (groupId) => `/groups/${groupId}/tracking/backlog`;

export const backlogApi = {
  list: (groupId, params) => httpClient.get(baseUrl(groupId), { params }),
  create: (groupId, payload) => httpClient.post(baseUrl(groupId), payload),
  update: (groupId, backlogId, payload) =>
    httpClient.put(`${baseUrl(groupId)}/${backlogId}`, payload),
  archive: (groupId, backlogId) => httpClient.delete(`${baseUrl(groupId)}/${backlogId}`),
  promote: (groupId, backlogId, payload) =>
    httpClient.post(`${baseUrl(groupId)}/${backlogId}/promote`, payload),
};
