import { useApiQuery } from "@/shared/hooks/useApiQuery";
import { toList } from "@/shared/utils/collection";
import { semesterApi } from "@/features/semesters/api/semesterApi";

const NO_SEMESTERS = [];

export const useSemesters = ({ enabled, onError } = {}) => {
  const { data, setData, isLoading, refetch } = useApiQuery(semesterApi.list, {
    enabled,
    onError,
    initialData: NO_SEMESTERS,
    select: toList,
  });
  return { semesters: data, setSemesters: setData, isLoading, refetch };
};
