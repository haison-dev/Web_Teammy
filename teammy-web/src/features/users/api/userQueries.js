import { userApi } from "@/features/users/api/userApi";
import { toList } from "@/shared/utils/collection";

export const userKeys = {
  all: () => ["users"],
  search: (params = {}) => ["users", "search", params],
  adminList: (params = {}) => ["users", "admin", "list", params],
  adminDetail: (userId) => ["users", "admin", "detail", String(userId)],
  positions: (majorId) => ["users", "positions", String(majorId ?? "")],
  majorStats: (params = {}) => ["users", "admin", "major-stats", params],
};

export const userQueries = {
  search: (params = {}) => ({
    queryKey: userKeys.search(params),
    queryFn: async () => toList((await userApi.list(params))?.data),
  }),
  positions: (majorId) => ({
    queryKey: userKeys.positions(majorId),
    queryFn: async () => toList((await userApi.listPositions(majorId))?.data),
    enabled: Boolean(majorId),
    staleTime: 5 * 60_000,
  }),
};
