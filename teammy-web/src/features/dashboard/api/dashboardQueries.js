import { dashboardApi } from "@/features/dashboard/api/dashboardApi";

export const dashboardKeys = {
  admin: () => ["dashboard", "system"],
  moderator: (semesterId) => ["dashboard", "moderator", String(semesterId)],
};

export const dashboardQueries = {
  admin: () => ({
    queryKey: dashboardKeys.admin(),
    queryFn: async () => (await dashboardApi.getAdminStats())?.data ?? null,
  }),
  moderator: (semesterId) => ({
    queryKey: dashboardKeys.moderator(semesterId),
    queryFn: async () => (await dashboardApi.getModeratorStats({ semesterId }))?.data ?? null,
    enabled: Boolean(semesterId),
  }),
};
