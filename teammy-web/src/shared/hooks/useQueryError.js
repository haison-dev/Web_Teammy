import { useEffect, useRef } from "react";

/**
 * TanStack Query v5 bỏ onError trong useQuery: hook này gọi onError một lần cho mỗi lỗi mới của query.
 * Dùng để giữ thông báo lỗi ("Không thể tải ...") như trước.
 */
export const useQueryError = (error, onError) => {
  const latest = useRef(onError);
  useEffect(() => {
    latest.current = onError;
  });
  useEffect(() => {
    if (error) latest.current?.(error);
  }, [error]);
};
