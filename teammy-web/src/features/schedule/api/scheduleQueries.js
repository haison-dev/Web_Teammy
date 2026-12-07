import { scheduleApi } from "@/features/schedule/api/scheduleApi";
import { toList } from "@/shared/utils/collection";

const EMPTY = { semesterId: null, milestones: [], sessions: [] };

export const scheduleKeys = {
  all: () => ["schedule"],
  mine: (semesterId) => ["schedule", "mine", semesterId ?? "active"],
  semester: (semesterId) => ["schedule", "semester", String(semesterId)],
  groups: (semesterId) => ["schedule", "groups", String(semesterId)],
};

export const scheduleQueries = {
  mine: (semesterId) => ({
    queryKey: scheduleKeys.mine(semesterId),
    queryFn: async () => (await scheduleApi.mine(semesterId))?.data ?? EMPTY,
  }),
  semester: (semesterId) => ({
    queryKey: scheduleKeys.semester(semesterId),
    queryFn: async () => (await scheduleApi.getBySemester(semesterId))?.data ?? EMPTY,
    enabled: Boolean(semesterId),
  }),
  groups: (semesterId, enabled = true) => ({
    queryKey: scheduleKeys.groups(semesterId),
    queryFn: async () => toList((await scheduleApi.listGroups(semesterId))?.data),
    enabled: Boolean(semesterId) && enabled,
  }),
};
