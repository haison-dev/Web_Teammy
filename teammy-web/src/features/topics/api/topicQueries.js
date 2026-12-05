import { topicApi } from "@/features/topics/api/topicApi";
import { toList } from "@/shared/utils/collection";

export const topicKeys = {
  all: () => ["topics"],
  list: (params = {}) => ["topics", "list", params],
  ownedOpen: () => ["topics", "owned-open"],
  owned: () => ["topics", "owned"],
  detail: (topicId) => ["topics", "detail", String(topicId)],
};

export const topicQueries = {
  list: (params = {}) => ({
    queryKey: topicKeys.list(params),
    queryFn: async () => toList((await topicApi.list(params))?.data),
  }),
  ownedOpen: () => ({
    queryKey: topicKeys.ownedOpen(),
    queryFn: async () => toList((await topicApi.listOwnedOpen())?.data),
  }),
  owned: () => ({
    queryKey: topicKeys.owned(),
    queryFn: async () => toList((await topicApi.listOwned())?.data),
  }),
  detail: (topicId) => ({
    queryKey: topicKeys.detail(topicId),
    queryFn: async () => (await topicApi.getById(topicId))?.data ?? null,
    enabled: Boolean(topicId),
  }),
};
