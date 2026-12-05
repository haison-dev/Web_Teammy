import { meetingApi } from "@/features/meetings/api/meetingApi";

export const meetingKeys = {
  all: () => ["meetings"],
  week: (mentorId, weekStart) => ["meetings", "week", mentorId, weekStart],
  upcoming: () => ["meetings", "upcoming"],
};

export const meetingQueries = {
  upcoming: () => ({
    queryKey: meetingKeys.upcoming(),
    queryFn: async () => (await meetingApi.listUpcoming())?.data ?? [],
  }),
  week: (mentorId, weekStart) => ({
    queryKey: meetingKeys.week(mentorId, weekStart),
    queryFn: async () => (await meetingApi.getSchedule(mentorId, weekStart))?.data ?? null,
    enabled: Boolean(mentorId),
  }),
};
