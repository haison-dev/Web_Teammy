import { create } from "zustand";
import { persist } from "zustand/middleware";
import { authApi } from "@/features/auth/api/authApi";
import { normalizeRole } from "@/features/auth/utils/roleUtils";
import { queryClient } from "@/shared/api/queryClient";
import { authKeys } from "@/features/auth/api/authQueries";
import { useLoginModalStore } from "@/features/auth/store/loginModalStore";

// Token nằm trong cookie HttpOnly nên frontend không giữ và không đọc được. Chỉ nhớ đã đăng nhập hay chưa.
const SIGNED_OUT = { isAuthenticated: false, role: null, userInfo: null };

const toUserInfo = (user) => {
  const displayName = user.displayName || user.name || "";
  return {
    userId: user.userId,
    email: user.email,
    displayName,
    name: displayName,
    phone: user.phone || "",
    gender: user.gender || "",
    majorId: user.majorId || "",
    // /auth/me trả chuyên ngành dạng major: { majorId, name }.
    majorName: user.majorName || user.major?.name || "",
    skills: user.skills || "",
    photoURL: user.avatarUrl || user.photoURL || "",
    role: user.role,
    emailVerified: !!user.emailVerified,
    skillsCompleted: !!user.skillsCompleted,
    mustChangePassword: !!user.mustChangePassword,
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
    semester: user.semester || null,
  };
};

export const useAuthStore = create(
  persist(
    (set, get) => ({
      ...SIGNED_OUT,

      /** Đăng nhập rồi tải hồ sơ. Trả về userInfo; ném ApiError khi thất bại. */
      async login(email, password) {
        await authApi.login({ email, password });
        try {
          return await get().refreshUser();
        } catch (error) {
          set(SIGNED_OUT);
          throw error;
        }
      },

      async refreshUser() {
        const { data } = await authApi.getMe();
        queryClient.setQueryData(authKeys.me(), data ?? null);
        const userInfo = toUserInfo(data);
        set({ isAuthenticated: true, userInfo, role: normalizeRole(userInfo.role) || null });
        return userInfo;
      },

      /** Cập nhật một phần thông tin người dùng đang đăng nhập. */
      updateUserInfo(changes) {
        set((state) => ({ userInfo: { ...state.userInfo, ...changes } }));
      },

      logout() {
        set(SIGNED_OUT);
        useLoginModalStore.setState({ signedOut: true });
        // Dữ liệu đệm phụ thuộc người đăng nhập (vai trò trong nhóm...): xóa để tài khoản sau không thấy.
        queryClient.clear();
        // Báo máy chủ xóa cookie; lỗi mạng không được chặn việc đăng xuất ở giao diện.
        authApi.logout().catch(() => {});
      },
    }),
    {
      name: "teammy-auth",
      version: 1,
      // Bản cũ lưu accessToken trong localStorage: bỏ khỏi dữ liệu đã lưu.
      migrate: (persisted) => ({
        isAuthenticated: !!persisted?.userInfo,
        role: persisted?.role ?? null,
        userInfo: persisted?.userInfo ?? null,
      }),
      partialize: ({ isAuthenticated, role, userInfo }) => ({ isAuthenticated, role, userInfo }),
    },
  ),
);
