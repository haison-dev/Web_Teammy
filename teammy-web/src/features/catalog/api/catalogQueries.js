import { majorApi } from "@/features/catalog/api/majorApi";
import { skillApi } from "@/features/catalog/api/skillApi";
import { positionApi } from "@/features/catalog/api/positionApi";
import { toList } from "@/shared/utils/collection";

// Danh mục (chuyên ngành, kỹ năng, vị trí) hiếm khi đổi: giữ 5 phút; trang quản lý tự làm mới sau khi sửa.
const CATALOG_STALE = 5 * 60_000;

export const catalogKeys = {
  majors: () => ["catalog", "majors"],
  skills: (params = {}) => ["catalog", "skills", params],
  allSkills: () => ["catalog", "skills"],
  positions: (params = {}) => ["catalog", "positions", params],
  allPositions: () => ["catalog", "positions"],
};

export const catalogQueries = {
  majors: () => ({
    queryKey: catalogKeys.majors(),
    queryFn: async () => toList((await majorApi.list())?.data),
    staleTime: CATALOG_STALE,
  }),
  skills: (params = {}) => ({
    queryKey: catalogKeys.skills(params),
    queryFn: async () => toList((await skillApi.list(params))?.data),
    staleTime: CATALOG_STALE,
  }),
  positions: (params = {}) => ({
    queryKey: catalogKeys.positions(params),
    queryFn: async () => toList((await positionApi.list(params))?.data),
    staleTime: CATALOG_STALE,
  }),
};
