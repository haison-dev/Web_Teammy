import { matchingApi } from "@/features/matching/api/matchingApi";
import { toList } from "@/shared/utils/collection";

// Gợi ý theo nhóm nằm dưới ["group", id] để thao tác ghi của nhóm làm mới luôn các gợi ý.
export const matchingKeys = {
  posts: () => ["matching", "posts"],
  candidates: (groupId, postId) => ["group", String(groupId), "recommendations", "candidates", postId ?? null],
  topics: (groupId) => ["group", String(groupId), "recommendations", "topics"],
  postRequirements: (postId) => ["matching", "post-requirements", String(postId)],
  formation: (semesterId) => ["matching", "formation", semesterId],
};

export const matchingQueries = {
  posts: () => ({
    queryKey: matchingKeys.posts(),
    queryFn: async () => toList((await matchingApi.recommendedPosts({ limit: 20 }))?.data),
  }),
  candidates: (groupId, postId) => ({
    queryKey: matchingKeys.candidates(groupId, postId),
    queryFn: async () => (await matchingApi.recommendedCandidates(groupId, postId ? { postId } : undefined))?.data ?? null,
  }),
  topics: (groupId) => ({
    queryKey: matchingKeys.topics(groupId),
    queryFn: async () => toList((await matchingApi.recommendedTopics(groupId))?.data),
  }),
  postRequirements: (postId) => ({
    queryKey: matchingKeys.postRequirements(postId),
    queryFn: async () => toList((await matchingApi.postRequirements(postId))?.data),
  }),
  formation: (semesterId) => ({
    queryKey: matchingKeys.formation(semesterId),
    queryFn: async () => (await matchingApi.formationPreview(semesterId))?.data ?? null,
  }),
};
