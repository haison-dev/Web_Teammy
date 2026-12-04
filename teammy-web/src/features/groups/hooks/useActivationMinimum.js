import { useQuery } from "@tanstack/react-query";
import { semesterQueries } from "@/features/semesters/api/semesterQueries";

// Sĩ số tối thiểu để kích hoạt nhóm: sĩ số tối thiểu của học kỳ đang chạy, không vượt quá sĩ số tối đa của nhóm (khớp backend).
export const useActivationMinimum = (maxMembers) => {
  const { data } = useQuery(semesterQueries.active());
  const min = Number(data?.policy?.desiredGroupSizeMin) || maxMembers || 0;
  return maxMembers ? Math.min(min, maxMembers) : min;
};
