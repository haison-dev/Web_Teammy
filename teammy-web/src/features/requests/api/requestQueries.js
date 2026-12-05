import { groupKeys } from "@/features/groups/api/groupQueries";
import { requestApi } from "@/features/requests/api/requestApi";

export const requestKeys = {
  all: (groupId) => [...groupKeys.all(groupId), "requests"],
  list: (groupId) => [...groupKeys.all(groupId), "requests", "list"],
  detail: (groupId, requestId) => [...groupKeys.all(groupId), "requests", "detail", String(requestId)],
};

export const requestQueries = {
  list: (groupId) => ({
    queryKey: requestKeys.list(groupId),
    queryFn: async () => (await requestApi.list(groupId))?.data ?? [],
    enabled: Boolean(groupId),
  }),
  detail: (groupId, requestId) => ({
    queryKey: requestKeys.detail(groupId, requestId),
    queryFn: async () => (await requestApi.getById(groupId, requestId))?.data ?? null,
    enabled: Boolean(groupId && requestId),
  }),
};
