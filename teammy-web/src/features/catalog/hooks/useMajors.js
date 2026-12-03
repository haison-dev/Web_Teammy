import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { catalogKeys, catalogQueries } from "@/features/catalog/api/catalogQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";

const NO_MAJORS = [];

/** Danh sách chuyên ngành (lưu đệm dùng chung toàn app). setMajors sửa thẳng bộ đệm. */
export const useMajors = ({ enabled = true, onError } = {}) => {
  const queryClient = useQueryClient();
  const query = useQuery({ ...catalogQueries.majors(), enabled });
  useQueryError(query.error, onError);
  const setMajors = useCallback(
    (updater) => queryClient.setQueryData(catalogKeys.majors(), (prev = []) => (typeof updater === "function" ? updater(prev) : updater)),
    [queryClient],
  );
  return { majors: query.data ?? NO_MAJORS, setMajors, isLoading: query.isLoading, refetch: query.refetch };
};
