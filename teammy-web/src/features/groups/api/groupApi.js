import { httpClient } from "@/shared/api/httpClient";

export const groupApi = {
  list: () => httpClient.get("/groups"),
  // Mentor: các nhóm đang tuyển để xin hướng dẫn.
  listRecruiting: () => httpClient.get("/groups", { params: { status: "recruiting" } }),
  listMine: () => httpClient.get("/groups/my"),
  getMembership: () => httpClient.get("/groups/membership"),
  // Nhật ký hoạt động của nhóm (limit, before = mốc thời gian để tải trang cũ hơn).
  getActivity: (groupId, params) => httpClient.get(`/groups/${groupId}/activity`, { params }),
  getById: (groupId) => httpClient.get(`/groups/${groupId}`),
  create: (payload) => httpClient.post("/groups", payload),
  update: (groupId, payload) => httpClient.patch(`/groups/${groupId}`, payload),
  activate: (groupId) => httpClient.post(`/groups/${groupId}/activate`),

  // Thành viên
  listMembers: (groupId) => httpClient.get(`/groups/${groupId}/members`),
  removeMember: (groupId, memberId) =>
    httpClient.delete(`/groups/${groupId}/members/${memberId}`),
  // Moderator điều phối thành viên; mọi thao tác kèm lý do (payload.reason).
  placeStudent: (groupId, payload) => httpClient.post(`/moderator/groups/${groupId}/members`, payload),
  transferMember: (groupId, userId, payload) =>
    httpClient.post(`/moderator/groups/${groupId}/members/${userId}/transfer`, payload),
  removeMemberAsModerator: (groupId, userId, payload) =>
    httpClient.post(`/moderator/groups/${groupId}/members/${userId}/remove`, payload),
  changeLeaderAsModerator: (groupId, payload) => httpClient.post(`/moderator/groups/${groupId}/leader`, payload),
  dissolve: (groupId, payload) => httpClient.post(`/moderator/groups/${groupId}/dissolve`, payload),
  merge: (groupId, payload) => httpClient.post(`/moderator/groups/${groupId}/merge`, payload),
  assignTopic: (id, data) => httpClient.post(`/moderator/groups/${id}/topic`, data),
  releaseTopic: (id, data) => httpClient.post(`/moderator/groups/${id}/topic/release`, data),
  setMentors: (id, data) => httpClient.post(`/moderator/groups/${id}/mentors`, data),
  activateAsModerator: (id, data) => httpClient.post(`/moderator/groups/${id}/activate`, data),
  closeAsModerator: (id, data) => httpClient.post(`/moderator/groups/${id}/close`, data),
  handleMentorInvitation: (id, invitationId, action, data) =>
    httpClient.post(`/moderator/groups/${id}/mentor-invitations/${invitationId}/${action}`, data),
  leave: (groupId) => httpClient.delete(`/groups/${groupId}/members/me`),
  transferLeader: (groupId, newLeaderUserId) =>
    httpClient.post(`/groups/${groupId}/leader/transfer`, { newLeaderUserId }),

  // Lời mời và đơn xin tham gia
  inviteMember: (groupId, payload) => httpClient.post(`/groups/${groupId}/invites`, payload),
  inviteMentor: (groupId, payload) =>
    httpClient.post(`/groups/${groupId}/mentor-invites`, payload),
  sendMentorRequest: (groupId, payload) =>
    httpClient.post(`/groups/${groupId}/mentor-requests`, payload),
  listPendingRequests: (groupId) => httpClient.get(`/groups/${groupId}/pending`),
  applyViaPost: (postId, payload = {}) =>
    httpClient.post(`/recruitment-posts/${postId}/applications`, payload),
  acceptJoinRequest: (groupId, requestId, payload = {}) =>
    httpClient.post(`/groups/${groupId}/pending/${requestId}/accept`, payload),
  rejectJoinRequest: (groupId, requestId, payload = {}) =>
    httpClient.post(`/groups/${groupId}/pending/${requestId}/reject`, payload),

  // Đóng nhóm
  close: (groupId) => httpClient.post(`/groups/${groupId}/close`),
  confirmClose: (groupId) => httpClient.post(`/groups/${groupId}/close/confirm`),
  rejectClose: (groupId) => httpClient.post(`/groups/${groupId}/close/reject`),
};
