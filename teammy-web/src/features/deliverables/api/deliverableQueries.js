import { deliverableApi } from "@/features/deliverables/api/deliverableApi";
import { groupKeys } from "@/features/groups/api/groupQueries";

const EMPTY_OVERVIEW = { requirements: [], groups: [] };

export const deliverableKeys = {
  all: () => ["deliverables"],
  semester: (semesterId) => ["deliverables", "semester", String(semesterId)],
  group: (groupId) => [...groupKeys.all(groupId), "deliverables"],
};

export const deliverableQueries = {
  semester: (semesterId) => ({
    queryKey: deliverableKeys.semester(semesterId),
    queryFn: async () => (await deliverableApi.listBySemester(semesterId))?.data ?? EMPTY_OVERVIEW,
    enabled: Boolean(semesterId),
  }),
  group: (groupId) => ({
    queryKey: deliverableKeys.group(groupId),
    queryFn: async () => (await deliverableApi.listByGroup(groupId))?.data ?? [],
    enabled: Boolean(groupId),
  }),
};

/** Làm mới khóa tổng hợp của kỳ và dữ liệu sản phẩm của nhóm (một nhóm, hoặc mọi nhóm khi không có groupId). */
export const invalidateDeliverables = (queryClient, groupId) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: deliverableKeys.all() }),
    queryClient.invalidateQueries({
      predicate: ({ queryKey }) => {
        if (queryKey.length < 3) return false;
        const target = deliverableKeys.group(groupId ?? queryKey[1]);
        return target.every((part, i) => queryKey[i] === part);
      },
    }),
  ]);
