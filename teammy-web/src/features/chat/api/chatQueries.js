import { chatApi } from "@/features/chat/api/chatApi";
import { toList } from "@/shared/utils/collection";

export const chatKeys = {
  all: () => ["chat"],
  conversations: () => ["chat", "conversations"],
  messages: (kind, id) => ["chat", "messages", kind, String(id)],
};

export const chatQueries = {
  conversations: () => ({
    queryKey: chatKeys.conversations(),
    queryFn: async () => toList((await chatApi.listConversations())?.data),
  }),
};
