import { httpClient } from "@/shared/api/httpClient";

export const matchingApi = {
  // Bài tuyển phù hợp với kỹ năng của sinh viên đang đăng nhập.
  recommendedPosts: (params) => httpClient.get("/recommendations/posts", { params }),
  // Sinh viên chưa có nhóm phù hợp với bài tuyển của nhóm (chỉ trưởng nhóm).
  recommendedCandidates: (groupId, params) => httpClient.get(`/recommendations/groups/${groupId}/candidates`, { params }),
  recommendedTopics: (groupId) => httpClient.get(`/recommendations/groups/${groupId}/topics`),
  postRequirements: (postId) => httpClient.get(`/recruitment-posts/${postId}/skill-requirements`),
  // Điều phối viên: đề xuất gom nhóm và xác nhận tạo nhóm.
  formationPreview: (semesterId) => httpClient.get("/moderator/groups/formation", { params: { semesterId } }),
  formationConfirm: (body) => httpClient.post("/moderator/groups/formation", body),
};
