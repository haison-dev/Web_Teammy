import { useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { permissionApi } from "@/features/permissions/api/permissionApi";
import { permissionKeys, permissionQueries } from "@/features/permissions/api/permissionQueries";
import { MANAGED_ROLES, getLockReason } from "@/features/permissions/utils/permissionUtils";
import { getErrorMessage } from "@/shared/api/apiError";
import { confirm, notify } from "@/shared/feedback/feedbackStore";

/**
 * Trang phân quyền (admin): ma trận quyền theo vai trò. Thay đổi giữ ở bản nháp cho tới khi bấm lưu từng vai trò.
 * `draft[role]` chỉ có khi vai trò đã được sửa; chưa sửa thì dùng quyền lấy từ máy chủ.
 */
export function useManageRoles() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState({});
  const [pendingRole, setPendingRole] = useState("");
  const catalog = useQuery(permissionQueries.catalog());
  const roleQueries = useQueries({ queries: MANAGED_ROLES.map((role) => permissionQueries.role(role.key)) });

  const saved = Object.fromEntries(
    MANAGED_ROLES.map((role, index) => [role.key, roleQueries[index].data?.permissions ?? []]),
  );
  const granted = (role) => draft[role] ?? saved[role];
  const isDirty = (role) => {
    if (!draft[role]) return false;
    const current = new Set(saved[role]);
    return draft[role].length !== current.size || draft[role].some((key) => !current.has(key));
  };

  function has(role, key) {
    return granted(role).includes(key);
  }

  function toggle(role, permission) {
    if (getLockReason(permission, role) || pendingRole) return;
    const next = has(role, permission.key)
      ? granted(role).filter((key) => key !== permission.key)
      : [...granted(role), permission.key];
    setDraft((current) => ({ ...current, [role]: next }));
  }

  function discard(role) {
    setDraft((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== role)));
  }

  async function apply(role, request, message) {
    setPendingRole(role);
    try {
      const { data } = await request();
      queryClient.setQueryData(permissionKeys.role(role), data);
      discard(role);
      notify.success(message);
    } catch (error) {
      notify.error("Không thể lưu phân quyền", getErrorMessage(error, "Vui lòng thử lại."));
    } finally {
      setPendingRole("");
    }
  }

  const save = (role) => isDirty(role) && !pendingRole
    ? apply(role, () => permissionApi.updateRole(role, draft[role]), "Đã lưu phân quyền. Thay đổi có hiệu lực ngay.")
    : undefined;

  async function reset(role) {
    if (pendingRole) return;
    const label = MANAGED_ROLES.find((item) => item.key === role)?.label ?? role;
    if (!await confirm({
      title: "Khôi phục mặc định",
      content: `Đặt lại toàn bộ quyền của ${label} về mặc định?`,
      okText: "Khôi phục",
    })) return;
    await apply(role, () => permissionApi.resetRole(role), "Đã khôi phục quyền mặc định.");
  }

  const failed = catalog.error || roleQueries.find((query) => query.error)?.error;
  return {
    roles: MANAGED_ROLES,
    modules: catalog.data ?? [],
    loading: catalog.isPending || roleQueries.some((query) => query.isPending),
    error: failed ? getErrorMessage(failed, "Không tải được phân quyền.") : "",
    has, toggle, save, reset, discard, isDirty, pendingRole,
    lockReason: getLockReason,
  };
}
