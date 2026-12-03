import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { groupMonitoringQueries } from "@/features/groups/api/groupMonitoringQueries";
import { semesterQueries } from "@/features/semesters/api/semesterQueries";
import { getErrorMessage } from "@/shared/api/apiError";

export function useGroupMonitoring() {
  const [filter, setFilter] = useState({ semesterId: "", page: 1 });
  const semestersQuery = useQuery(semesterQueries.list());
  const semesters = semestersQuery.data ?? [];
  const semesterId = filter.semesterId || semesters.find((semester) => semester.isActive)?.semesterId || semesters[0]?.semesterId;
  const overview = useQuery(groupMonitoringQueries.overview(semesterId));
  const students = useQuery({
    ...groupMonitoringQueries.students(semesterId, filter.page),
    placeholderData: (previous, query) => query?.queryKey[3] === semesterId ? previous : undefined,
  });
  const error = semestersQuery.error || overview.error || students.error;

  return {
    semesters,
    semesterId,
    overview: overview.data ?? null,
    students: students.data ?? null,
    loading: semestersQuery.isPending || (Boolean(semesterId) && overview.isPending),
    studentsLoading: students.isFetching,
    error: error ? getErrorMessage(error, "Không tải được dữ liệu giám sát.") : "",
    selectSemester: (value) => setFilter({ semesterId: value, page: 1 }),
    selectPage: (page) => setFilter({ semesterId, page }),
  };
}
