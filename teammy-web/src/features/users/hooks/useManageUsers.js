import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { userApi } from "@/features/users/api/userApi";
import { userKeys } from "@/features/users/api/userQueries";
import { toList } from "@/shared/utils/collection";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { useAuthStore } from "@/features/auth/store/authStore";
import { getErrorMessage } from "@/shared/api/apiError";
import { ROUTER_URL } from "@/shared/constants/routes";

export const ROLE_FILTERS = ["All Roles", "Admin", "Mentor", "Moderator", "Student"];
export const STATUS_FILTERS = ["All Status", "Active", "Suspended"];
export const ALL_MAJOR = "All Major";

const capitalize = (value) => (value ? String(value).charAt(0).toUpperCase() + String(value).slice(1) : "");

/** Chuyển người dùng từ API sang hàng hiển thị. */
export const toUserRow = (u, idx = 0) => ({
  key: u.userId || u.id || idx,
  name: u.displayName || u.name || "",
  email: u.email || "",
  role: capitalize(u.role),
  phone: u.phone || "",
  major: u.majorName || "",
  studentCode: u.studentCode || null,
  avatarUrl: u.avatarUrl || null,
  displayName: u.displayName || u.name || "",
  majorId: u.majorId || null,
  isActive: Boolean(u.isActive),
  status: u.isActive ? "Active" : "Suspended",
  raw: u,
});

/**
 * Trang quản lý người dùng (admin): danh sách, lọc theo vai trò/trạng thái/chuyên ngành, tìm theo tên hoặc email,
 * xem chi tiết, khóa tài khoản. Thêm và sửa dùng useUserAddForm, useUserEditForm.
 */
export const useManageUsers = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ role: "All Roles", status: "All Status", major: ALL_MAJOR, search: "" });
  const [selectedUser, setSelectedUser] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const queryClient = useQueryClient();
  const [detailLoading, setDetailLoading] = useState(false);
  const { majors } = useMajors({ onError: () => notify.error("Không thể tải chuyên ngành") });

  // Bộ đệm lưu sẵn hàng hiển thị; thêm/sửa/khóa sửa thẳng bộ đệm, không tải lại cả danh sách.
  const listKey = userKeys.adminList();
  const usersQuery = useQuery({
    queryKey: listKey,
    queryFn: async () => toList((await userApi.adminList())?.data).map(toUserRow),
  });
  useQueryError(usersQuery.error, () => notify.error("Không tải được danh sách người dùng"));
  const userList = usersQuery.data ?? [];
  const loading = usersQuery.isLoading;
  const setUserList = (updater) => queryClient.setQueryData(listKey, (prev = []) => updater(prev));

  const openDetail = async (user) => {
    setSelectedUser(user);
    setIsDetailOpen(true);
    setDetailLoading(true);
    try {
      const userId = user.raw?.userId || user.key;
      const payload = await queryClient.fetchQuery({
        queryKey: userKeys.adminDetail(userId),
        queryFn: async () => (await userApi.adminGetById(userId))?.data ?? null,
      });
      const fullUser = Array.isArray(payload) ? payload[0] : payload;
      setSelectedUser({
        ...user,
        displayName: fullUser?.displayName || user.name,
        phone: fullUser?.phone || user.phone,
        major: fullUser?.majorName || user.major,
        studentCode: fullUser?.studentCode || user.studentCode,
        gender: fullUser?.gender || null,
        createdAt: fullUser?.createdAt || null,
        emailVerified: fullUser?.emailVerified || false,
        raw: fullUser,
        avatarUrl: fullUser?.avatarUrl || user.avatarUrl,
      });
    } catch {
      notify.error("Không tải được chi tiết người dùng");
    } finally {
      setDetailLoading(false);
    }
  };

  const openEdit = (user) => {
    setSelectedUser(user);
    setIsEditOpen(true);
  };

  const ban = async (user) => {
    const name = user.displayName || user.name;
    const ok = await confirm({
      title: "Cấm {name}?"?.replace("{name}", user.displayName) || `Ban ${user.displayName}?`,
      content:
        "Bạn có chắc chắn muốn cấm {name} khỏi nền tảng? Hành động này không thể hoàn tác."?.replace("{name}", user.displayName) ||
        `Are you sure you want to ban ${user.displayName}? This action can be undone later.`,
      okText: "Cấm Người Dùng",
      cancelText: "Hủy",
      danger: true,
    });
    if (!ok) return;
    try {
      await userApi.adminBan(user.raw?.userId || user.key);
      setUserList((prev) => prev.map((u) => (u.key === user.key ? { ...u, isActive: false, status: "Suspended" } : u)));
      queryClient.removeQueries({ queryKey: userKeys.adminDetail(user.raw?.userId || user.key) });
      notify.success("Người dùng đã bị cấm thành công."?.replace("{name}", name) || `${name} has been banned.`);
    } catch {
      notify.error("Cấm người dùng thất bại."?.replace("{name}", name) || `Failed to ban ${name}`);
    }
  };

  const logoutUser = async (user) => {
    const ok = await confirm({
      title: "Đăng xuất tài khoản",
      content: `Đăng xuất ${user.displayName} khỏi mọi thiết bị?`,
      okText: "Đăng xuất",
    });
    if (!ok) return;

    const userId = user.raw?.userId || user.key;
    try {
      await userApi.adminLogoutAll(userId);
      const session = useAuthStore.getState();
      if (session.userInfo?.userId === userId) {
        session.logout();
        navigate(ROUTER_URL.COMMON.LOGIN, { replace: true });
      }
      notify.success("Đã đăng xuất tài khoản khỏi mọi thiết bị.");
    } catch (error) {
      notify.error("Không thể đăng xuất tài khoản", getErrorMessage(error, "Vui lòng thử lại."));
    }
  };

  const searchText = filters.search.toLowerCase();
  const filteredUsers = userList.filter(
    (user) =>
      (filters.role === "All Roles" || user.role === filters.role) &&
      (filters.status === "All Status" ||
        (filters.status === "Active" && user.isActive) ||
        (filters.status === "Suspended" && !user.isActive)) &&
      (filters.major === ALL_MAJOR || user.major === filters.major) &&
      (user.name.toLowerCase().includes(searchText) || user.email.toLowerCase().includes(searchText)),
  );

  return {
    loading,
    users: filteredUsers,
    allUsers: userList,
    majors,
    filters,
    setFilter: (name, value) => setFilters((prev) => ({ ...prev, [name]: value })),
    selectedUser,
    isDetailOpen,
    detailLoading,
    openDetail,
    closeDetail: () => setIsDetailOpen(false),
    isEditOpen,
    openEdit,
    closeEdit: () => setIsEditOpen(false),
    /** Gọi sau khi useUserEditForm lưu xong. */
    applyEdit: (updatedUser) => {
      setUserList((prev) => prev.map((u) => (u.key === updatedUser.key ? updatedUser : u)));
      queryClient.removeQueries({ queryKey: userKeys.adminDetail(updatedUser.raw?.userId || updatedUser.key) });
    },
    isAddOpen,
    openAdd: () => setIsAddOpen(true),
    closeAdd: () => setIsAddOpen(false),
    /** Gọi sau khi useUserAddForm tạo xong. */
    applyAdd: (newUser) => setUserList((prev) => [newUser, ...prev]),
    ban,
    logoutUser,
    goToImport: () => navigate("/admin/import-users"),
  };
};
