import { QueryClient } from "@tanstack/react-query";

// Bộ nhớ đệm dữ liệu dùng chung cho cả app (TanStack Query).
// - staleTime 30s: chuyển qua lại giữa các trang trong 30s thì dùng lại dữ liệu, không gọi lại API.
// - Không tự tải lại khi quay lại tab trình duyệt: dữ liệu mới đã có realtime (SignalR) đẩy về.
// - Hai component cùng cần một khóa thì chỉ có một request.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});
