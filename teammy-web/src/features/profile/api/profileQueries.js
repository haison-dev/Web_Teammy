import { profileApi } from "@/features/profile/api/profileApi";

export const profileKeys = {
  all: () => ["profile"],
  mine: () => ["profile", "me"],
  byUser: (userId) => ["profile", "user", String(userId)],
};

export const profileQueries = {
  mine: () => ({
    queryKey: profileKeys.mine(),
    queryFn: async () => (await profileApi.getMine())?.data ?? null,
  }),
  byUser: (userId) => ({
    queryKey: profileKeys.byUser(userId),
    queryFn: async () => (await profileApi.getByUserId(userId))?.data ?? null,
    enabled: Boolean(userId),
  }),
};
