import { toList } from "@/shared/utils/collection";
import { announcementApi } from "./announcementApi";

export const announcementQueries = {
  planningOverview: (semesterId, majorId) => ({
    queryKey: ["announcements", "planningOverview", semesterId, majorId],
    queryFn: async () => (await announcementApi.getPlanningOverview({ semesterId, majorId })).data,
    enabled: Boolean(semesterId),
  }),
  students: (semesterId, majorId, page, enabled) => ({
    queryKey: ["announcements", "students", semesterId, majorId, page],
    queryFn: async () => (await announcementApi.previewRecipients({ scope: "students", semesterId, majorId, page })).data.recipients,
    enabled: enabled && Boolean(semesterId),
  }),
  inbox: (userId) => ({
    queryKey: ["announcements", "inbox", userId],
    queryFn: async () => toList((await announcementApi.list()).data),
    enabled: Boolean(userId),
  }),
};
