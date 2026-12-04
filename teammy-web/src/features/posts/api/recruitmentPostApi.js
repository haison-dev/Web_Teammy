import { httpClient } from "@/shared/api/httpClient";

export const recruitmentPostApi = {
  list: (params) => httpClient.get("/recruitment-posts", { params }),
  listByGroup: (groupId) => httpClient.get(`/recruitment-posts/group/${groupId}`),
  getById: (postId) => httpClient.get(`/recruitment-posts/${postId}`),
  create: (payload) => httpClient.post("/recruitment-posts", payload),
  update: (postId, payload) => httpClient.put(`/recruitment-posts/${postId}`, payload),
  remove: (postId) => httpClient.delete(`/recruitment-posts/${postId}`),
  withdrawApplication: (postId, applicationId) =>
    httpClient.post(`/recruitment-posts/${postId}/applications/${applicationId}/withdraw`),
};
