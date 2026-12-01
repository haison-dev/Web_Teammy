import { httpClient } from "@/shared/api/httpClient";

export const invitationApi = {
  list: (params) => httpClient.get("/invitations", { params }),
  accept: (invitationId) => httpClient.post(`/invitations/${invitationId}/accept`),
  decline: (invitationId) => httpClient.post(`/invitations/${invitationId}/decline`),

  // Lời mời phát sinh từ bài đăng cá nhân
  listFromProfilePosts: (params) =>
    httpClient.get("/profile-posts/my/invitations", { params }),
  acceptFromProfilePost: (postId, candidateId) =>
    httpClient.post(`/profile-posts/${postId}/invitations/${candidateId}/accept`),
  rejectFromProfilePost: (postId, candidateId) =>
    httpClient.post(`/profile-posts/${postId}/invitations/${candidateId}/reject`),
};
