import { mentorApi } from "@/features/mentors/api/mentorApi";

export const mentorKeys = {
  all: () => ["mentors"],
  directory: (params = {}) => ["mentors", "directory", params],
};

export const mentorQueries = {
  directory: (params = {}) => ({
    queryKey: mentorKeys.directory(params),
    queryFn: async () => (await mentorApi.listDirectory(params))?.data ?? null,
  }),
};
