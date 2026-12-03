import { permissionApi } from "@/features/permissions/api/permissionApi";
import { toList } from "@/shared/utils/collection";

export const permissionKeys = {
  all: () => ["permissions"],
  catalog: () => ["permissions", "catalog"],
  role: (role) => ["permissions", "role", role],
};

export const permissionQueries = {
  // Danh mục quyền gom theo module: [{ module, permissions: [{ key, name, description, lockedForAdmin, adminOnly }] }].
  catalog: () => ({
    queryKey: permissionKeys.catalog(),
    queryFn: async () => toList((await permissionApi.catalog())?.data),
  }),
  // Quyền đang bật của một vai trò: { role, permissions: string[] }.
  role: (role) => ({
    queryKey: permissionKeys.role(role),
    queryFn: async () => (await permissionApi.getRole(role))?.data ?? { role, permissions: [] },
  }),
};
