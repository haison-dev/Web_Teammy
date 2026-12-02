import { httpClient } from "@/shared/api/httpClient";

export const profilePostApi = {
  list: (params) => httpClient.get("/profile-posts", { params }),
  create: (payload) => httpClient.post("/profile-posts", payload),
  update: (postId, payload) => httpClient.put(`/profile-posts/${postId}`, payload),
  remove: (postId) => httpClient.delete(`/profile-posts/${postId}`),
  invite: (postId) => httpClient.post(`/profile-posts/${postId}/invites`, {}),
};
