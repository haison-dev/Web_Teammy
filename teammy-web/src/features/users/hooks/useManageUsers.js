import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { userApi } from "@/features/users/api/userApi";
import { toList } from "@/shared/utils/collection";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { useMajors } from "@/features/catalog/hooks/useMajors";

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
  const { t } = useTranslation();
  const [filters, setFilters] = useState({ role: "All Roles", status: "All Status", major: ALL_MAJOR, search: "" });
  const [selectedUser, setSelectedUser] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [userList, setUserList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const { majors } = useMajors({ onError: () => notify.error(t("failedLoadMajors") || "Failed to load majors") });

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const list = toList((await userApi.adminList()).data);
        if (mounted) setUserList(list.map(toUserRow));
      } catch {
        notify.error(t("failedLoadUsers") || "Failed to load users");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
    // Chỉ tải lần đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDetail = async (user) => {
    setSelectedUser(user);
    setIsDetailOpen(true);
    setDetailLoading(true);
    try {
      const payload = (await userApi.adminGetById(user.raw?.userId || user.key)).data;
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
      notify.error(t("failedLoadUserDetails") || "Failed to load user details");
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
      title: t("confirmBanTitle")?.replace("{name}", user.displayName) || `Ban ${user.displayName}?`,
      content:
        t("confirmBanContent")?.replace("{name}", user.displayName) ||
        `Are you sure you want to ban ${user.displayName}? This action can be undone later.`,
      okText: t("confirmBanOk") || "Confirm Ban",
      cancelText: t("confirmBanCancel") || "Cancel",
      danger: true,
    });
    if (!ok) return;
    try {
      await userApi.adminBan(user.raw?.userId || user.key);
      setUserList((prev) => prev.map((u) => (u.key === user.key ? { ...u, isActive: false } : u)));
      notify.success(t("userBannedSuccess")?.replace("{name}", name) || `${name} has been banned.`);
    } catch {
      notify.error(t("userBanFailed")?.replace("{name}", name) || `Failed to ban ${name}`);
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
    applyEdit: (updatedUser) => setUserList((prev) => prev.map((u) => (u.key === updatedUser.key ? updatedUser : u))),
    isAddOpen,
    openAdd: () => setIsAddOpen(true),
    closeAdd: () => setIsAddOpen(false),
    /** Gọi sau khi useUserAddForm tạo xong. */
    applyAdd: (newUser) => setUserList((prev) => [newUser, ...prev]),
    ban,
    goToImport: () => navigate("/admin/import-users"),
  };
};
