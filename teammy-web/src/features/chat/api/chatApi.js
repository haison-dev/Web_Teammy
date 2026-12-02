import { httpClient } from "@/shared/api/httpClient";
import { ApiError } from "@/shared/api/apiError";

const sessionUrl = (sessionId) => `/chat/sessions/${sessionId}/messages`;
const groupUrl = (groupId) => `/groups/${groupId}/chat/messages`;

export const chatApi = {
  listConversations: (params) => httpClient.get("/chat/conversations", { params }),
  async openDirectConversation(targetUserId) {
    if (!String(targetUserId ?? "").trim()) {
      throw new ApiError({ message: "Thiếu người nhận tin nhắn." });
    }
    // Gửi cả hai tên trường để tương thích với backend.
    return httpClient.post("/chat/conversations", { targetUserId, userId: targetUserId });
  },
  listMessages: (sessionId, params) => httpClient.get(sessionUrl(sessionId), { params }),
  sendMessage: (sessionId, content, type = "text") =>
    httpClient.post(sessionUrl(sessionId), { content, type }),
  listGroupMessages: (groupId, params) => httpClient.get(groupUrl(groupId), { params }),
  sendGroupMessage: (groupId, content, type = "text") =>
    httpClient.post(groupUrl(groupId), { content, type }),
};
