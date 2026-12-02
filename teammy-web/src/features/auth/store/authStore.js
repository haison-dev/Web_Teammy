import { create } from "zustand";
import { persist } from "zustand/middleware";
import { authApi } from "@/features/auth/api/authApi";
import { normalizeRole } from "@/features/auth/utils/roleUtils";

const SIGNED_OUT = { token: null, role: null, userInfo: null };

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
    majorName: user.majorName || "",
    skills: user.skills || "",
    photoURL: user.avatarUrl || user.photoURL || "",
    role: user.role,
    emailVerified: !!user.emailVerified,
    skillsCompleted: !!user.skillsCompleted,
    semester: user.semester || null,
  };
};

export const useAuthStore = create(
  persist(
    (set, get) => ({
      ...SIGNED_OUT,

      /** Đăng nhập rồi tải hồ sơ. Trả về userInfo; ném ApiError khi thất bại. */
      async login(email, password) {
        const { data } = await authApi.login({ email, password });
        set({ token: data.accessToken });
        try {
          return await get().refreshUser();
        } catch (error) {
          set(SIGNED_OUT);
          throw error;
        }
      },

      async refreshUser() {
        const { data } = await authApi.getMe();
        const userInfo = toUserInfo(data);
        set({ userInfo, role: normalizeRole(userInfo.role) || null });
        return userInfo;
      },

      /** Cập nhật một phần thông tin người dùng đang đăng nhập. */
      updateUserInfo(changes) {
        set((state) => ({ userInfo: { ...state.userInfo, ...changes } }));
      },

      logout() {
        set(SIGNED_OUT);
      },
    }),
    {
      name: "teammy-auth",
      partialize: ({ token, role, userInfo }) => ({ token, role, userInfo }),
    },
  ),
);
