import { useQuery } from "@tanstack/react-query";
import { semesterQueries } from "@/features/semesters/api/semesterQueries";

// Sĩ số tối thiểu để kích hoạt nhóm: sĩ số tối thiểu trong lịch của học kỳ của nhóm, không vượt quá sĩ số tối đa
// của nhóm (khớp GroupService.EvaluateActivationReadinessAsync). Chưa biết học kỳ của nhóm thì dùng học kỳ đang chạy.
export const useActivationMinimum = (maxMembers, semesterId) => {
  const groupSemester = useQuery(semesterQueries.detail(semesterId));
  const activeSemester = useQuery({ ...semesterQueries.active(), enabled: !semesterId });
  const policy = (semesterId ? groupSemester.data : activeSemester.data)?.policy;
  const min = Number(policy?.desiredGroupSizeMin) || maxMembers || 0;
  return maxMembers ? Math.min(min, maxMembers) : min;
};
