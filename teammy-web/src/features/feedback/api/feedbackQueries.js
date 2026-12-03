import { feedbackApi } from "@/features/feedback/api/feedbackApi";
import { groupKeys } from "@/features/groups/api/groupQueries";

export const feedbackKeys = {
  all: (groupId) => [...groupKeys.all(groupId), "feedback"],
  list: (groupId, params = {}) => [...groupKeys.all(groupId), "feedback", params],
};

export const feedbackQueries = {
  // Trả nguyên dữ liệu API (có thể là mảng hoặc dạng phân trang).
  list: (groupId, params = {}) => ({
    queryKey: feedbackKeys.list(groupId, params),
    queryFn: async () => (await feedbackApi.list(groupId, params))?.data ?? null,
    enabled: Boolean(groupId),
  }),
};
