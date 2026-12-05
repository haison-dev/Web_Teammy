import { httpClient } from "@/shared/api/httpClient";

const baseUrl = (groupId) => `/groups/${groupId}/requests`;

export const requestApi = {
  list: (groupId) => httpClient.get(baseUrl(groupId)),
  getById: (groupId, requestId) => httpClient.get(`${baseUrl(groupId)}/${requestId}`),
  create: (groupId, payload) => httpClient.post(baseUrl(groupId), payload),
  // formData: note, linkUrl và các tệp "files".
  submit: (groupId, requestId, formData) => httpClient.post(`${baseUrl(groupId)}/${requestId}/submissions`, formData),
  review: (groupId, requestId, submissionId, payload) =>
    httpClient.post(`${baseUrl(groupId)}/${requestId}/submissions/${submissionId}/review`, payload),
  cancel: (groupId, requestId) => httpClient.post(`${baseUrl(groupId)}/${requestId}/cancel`),
  // downloadPath do API trả về, tương đối với gốc API.
  downloadFile: (downloadPath) => httpClient.download(`/${downloadPath}`),
};
