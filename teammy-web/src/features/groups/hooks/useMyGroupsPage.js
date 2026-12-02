import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useMyGroups } from "@/features/groups/hooks/useMyGroups";

export const MY_GROUPS_TABS = ["groups", "applications", "overview"];

const formatRoleLabel = (role) =>
  role ? role.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/\s+/g, " ").trim() : "";

/**
 * Trang "Nhóm của tôi" (sinh viên): danh sách nhóm, tạo nhóm, rời nhóm, duyệt đơn ứng tuyển, xử lý lời mời.
 * Toàn bộ dữ liệu từ useMyGroups; thêm nhãn vai trò và tab con của mục ứng tuyển.
 */
export const useMyGroupsPage = () => {
  const navigate = useNavigate();
  const userInfo = useAuthStore((state) => state.userInfo);
  const [applicationSubTab, setApplicationSubTab] = useState("applications");
  const data = useMyGroups(navigate, userInfo);

  /** Nhãn vai trò trong nhóm: trưởng nhóm, hoặc vai trò đã dịch, mặc định "Member". */
  const getRoleLabel = (group) => {
    if (group.isLeader) return "Trưởng Nhóm";
    return formatRoleLabel(group.displayRole) || "Thành viên";
  };

  return { ...data, applicationSubTab, setApplicationSubTab, getRoleLabel };
};
