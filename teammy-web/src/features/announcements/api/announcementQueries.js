import { toList } from "@/shared/utils/collection";
import { announcementApi } from "./announcementApi";

export const announcementQueries = {
  inbox: (userId) => ({
    queryKey: ["announcements", "inbox", userId],
    queryFn: async () => toList((await announcementApi.list()).data),
    enabled: Boolean(userId),
  }),
};
