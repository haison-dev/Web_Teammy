import { useCallback, useEffect, useRef, useState } from "react";

const identity = (data) => data;

/**
 * Tải dữ liệu từ API và quản lý trạng thái tải, lỗi.
 *
 * @param request   Hàm gọi API, trả về ResponseData.
 * @param options.queryKey    Chuỗi hoặc số; đổi giá trị thì tải lại.
 * @param options.enabled     false thì chưa tải.
 * @param options.initialData Giá trị trước khi có dữ liệu. Truyền hằng số khai báo ngoài component.
 * @param options.select      Chuyển "data" thành dạng màn hình cần.
 * @param options.onError     Được gọi khi tải thất bại.
 */
export const useApiQuery = (
  request,
  { queryKey = "", enabled = true, initialData = null, select = identity, onError } = {},
) => {
  const [data, setData] = useState(initialData);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Giữ hàm mới nhất để refetch không đổi tham chiếu theo mỗi lần render.
  const latest = useRef({ request, select, onError });
  useEffect(() => {
    latest.current = { request, select, onError };
  });

  // Chỉ kết quả của lần gọi cuối cùng được ghi vào state.
  const requestId = useRef(0);

  const refetch = useCallback(async () => {
    const id = ++requestId.current;
    setIsLoading(true);
    setError(null);
    try {
      const response = await latest.current.request();
      const next = latest.current.select(response.data);
      if (id === requestId.current) setData(next);
      return next;
    } catch (caught) {
      if (id === requestId.current) {
        setError(caught);
        latest.current.onError?.(caught);
      }
      return null;
    } finally {
      if (id === requestId.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    refetch();
    return () => {
      requestId.current += 1;
      setIsLoading(false);
    };
  }, [enabled, queryKey, refetch]);

  return { data, setData, isLoading, error, refetch };
};
