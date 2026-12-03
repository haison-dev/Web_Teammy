import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { semesterKeys, semesterQueries } from "@/features/semesters/api/semesterQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";

const NO_SEMESTERS = [];

/** Danh sách học kỳ (lưu đệm dùng chung toàn app). setSemesters sửa thẳng bộ đệm. */
export const useSemesters = ({ enabled = true, onError } = {}) => {
  const queryClient = useQueryClient();
  const query = useQuery({ ...semesterQueries.list(), enabled });
  useQueryError(query.error, onError);
  const setSemesters = useCallback(
    (updater) => queryClient.setQueryData(semesterKeys.list(), (prev = []) => (typeof updater === "function" ? updater(prev) : updater)),
    [queryClient],
  );
  return { semesters: query.data ?? NO_SEMESTERS, setSemesters, isLoading: query.isLoading, refetch: query.refetch };
};
