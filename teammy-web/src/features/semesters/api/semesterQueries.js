import { semesterApi } from "@/features/semesters/api/semesterApi";
import { toList } from "@/shared/utils/collection";

export const semesterKeys = {
  all: () => ["semesters"],
  list: () => ["semesters", "list"],
  active: () => ["semesters", "active"],
  detail: (semesterId) => ["semesters", "detail", String(semesterId)],
  students: (semesterId) => ["semesters", "students", String(semesterId)],
  candidates: (id, q) => ["semesters", "candidates", id, q],
};

export const semesterQueries = {
  list: () => ({
    queryKey: semesterKeys.list(),
    queryFn: async () => toList((await semesterApi.list())?.data),
    staleTime: 5 * 60_000,
  }),
  detail: (semesterId) => ({
    queryKey: semesterKeys.detail(semesterId),
    queryFn: async () => (await semesterApi.getById(semesterId))?.data ?? null,
    enabled: Boolean(semesterId),
  }),
  students: (semesterId) => ({
    queryKey: semesterKeys.students(semesterId),
    queryFn: async () => toList((await semesterApi.listStudents(semesterId))?.data),
    enabled: Boolean(semesterId),
  }),
  candidates: (id, q) => ({
    queryKey: semesterKeys.candidates(id, q),
    queryFn: async () => toList((await semesterApi.searchCandidates(id, q))?.data),
  }),
  active: () => ({
    queryKey: semesterKeys.active(),
    queryFn: async () => (await semesterApi.getActive())?.data ?? null,
    staleTime: 5 * 60_000,
  }),
};
