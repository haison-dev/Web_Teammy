import { dashboardApi } from "@/features/dashboard/api/dashboardApi";
import { userApi } from "@/features/users/api/userApi";
import { userKeys } from "@/features/users/api/userQueries";
import { toList } from "@/shared/utils/collection";

export const dashboardKeys = {
  admin: (semesterId) => ["dashboard", "admin", String(semesterId)],
  moderator: (semesterId) => ["dashboard", "moderator", String(semesterId)],
};

export const dashboardQueries = {
  admin: (semesterId) => ({
    queryKey: dashboardKeys.admin(semesterId),
    queryFn: async () => (await dashboardApi.getAdminStats({ semesterId }))?.data ?? null,
    enabled: Boolean(semesterId),
  }),
  moderator: (semesterId) => ({
    queryKey: dashboardKeys.moderator(semesterId),
    queryFn: async () => (await dashboardApi.getModeratorStats({ semesterId }))?.data ?? null,
    enabled: Boolean(semesterId),
  }),
  majorStats: (semesterId) => ({
    queryKey: userKeys.majorStats({ semesterId }),
    queryFn: async () => toList((await userApi.getMajorStats({ semesterId }))?.data),
    enabled: Boolean(semesterId),
  }),
};
