import { httpClient } from "@/shared/api/httpClient";

export const groupMonitoringQueries = {
  overview: (semesterId) => ({
    queryKey: ["groups", "monitoring", "overview", semesterId],
    queryFn: async () => (await httpClient.get("/moderator/groups/overview", { params: { semesterId } })).data,
    enabled: Boolean(semesterId),
  }),
  students: (semesterId, page) => ({
    queryKey: ["groups", "monitoring", "students", semesterId, page],
    queryFn: async () => (await httpClient.get("/moderator/groups/unassigned-students", { params: { semesterId, page } })).data,
    enabled: Boolean(semesterId),
  }),
};
