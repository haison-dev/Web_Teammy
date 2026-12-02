import { useApiQuery } from "@/shared/hooks/useApiQuery";
import { toList } from "@/shared/utils/collection";
import { majorApi } from "@/features/catalog/api/majorApi";

const NO_MAJORS = [];

export const useMajors = ({ enabled, onError } = {}) => {
  const { data, setData, isLoading, refetch } = useApiQuery(majorApi.list, {
    enabled,
    onError,
    initialData: NO_MAJORS,
    select: toList,
  });
  return { majors: data, setMajors: setData, isLoading, refetch };
};
