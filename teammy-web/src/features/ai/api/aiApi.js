import { httpClient } from "@/shared/api/httpClient";

export const aiApi = {
  // Gợi ý
  suggestRecruitmentPosts: (payload) =>
    httpClient.post("/ai/recruitment-post-suggestions", payload),
  suggestTopics: (payload) => httpClient.post("/ai/topic-suggestions", payload),
  suggestProfilePosts: (payload) => httpClient.post("/ai/profile-post-suggestions", payload),

  // Tự động phân nhóm
  autoAssignTeams: (payload) => httpClient.post("/ai/auto-assign/teams", payload),
  autoAssignTopic: (payload) => httpClient.post("/ai/auto-assign/topic", payload),
  autoResolve: (payload) => httpClient.post("/ai/auto-resolve", payload),
  getSummary: (params) => httpClient.get("/ai/summary", { params }),
  getOptions: (params) => httpClient.get("/ai/options", { params }),

  // Soạn bài đăng và trợ lý nhóm
  generateGroupPost: (groupId) =>
    httpClient.post(`/ai-gateway/generate-post/group/${groupId}`, {}),
  generatePersonalPost: () => httpClient.post("/ai-gateway/generate-post/personal", {}),
  draftWithAssistant: (groupId, message) =>
    httpClient.post(`/groups/${groupId}/assistant/draft`, { message }),
  commitAssistantDraft: (groupId, draft) =>
    httpClient.post(`/groups/${groupId}/assistant/commit`, draft),
};
