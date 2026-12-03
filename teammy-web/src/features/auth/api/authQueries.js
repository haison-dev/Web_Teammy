import { authApi } from "@/features/auth/api/authApi";

export const authKeys = {
  me: () => ["auth", "me"],
};

export const authQueries = {
  // Người đang đăng nhập (/auth/me). Bộ đệm bị xóa khi đăng xuất.
  me: () => ({
    queryKey: authKeys.me(),
    queryFn: async () => (await authApi.getMe())?.data ?? null,
    staleTime: 5 * 60_000,
  }),
};
