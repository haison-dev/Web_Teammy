import { groupApi } from "@/features/groups/api/groupApi";
import { projectReportApi } from "@/features/workspace/api/projectReportApi";
import { toList } from "@/shared/utils/collection";

// Khóa bộ nhớ đệm cho dữ liệu của một nhóm. Mọi khóa bắt đầu bằng ["group", id] để
// invalidateQueries({ queryKey: groupKeys.all(id) }) tải lại toàn bộ dữ liệu của nhóm đó.
export const groupKeys = {
  // Danh sách nhóm (không thuộc một nhóm cụ thể).
  lists: () => ["groups"],
  mine: () => ["groups", "mine"],
  membership: () => ["groups", "membership"],
  list: (params = {}) => ["groups", "list", params],
  all: (groupId) => ["group", String(groupId)],
  detail: (groupId) => ["group", String(groupId), "detail"],
  members: (groupId) => ["group", String(groupId), "members"],
  // Báo cáo dự án (có completionPercent): trang nhóm lấy %, tab Báo cáo của workspace lấy cả báo cáo.
  project: (groupId) => ["group", String(groupId), "project"],
  pendingRequests: (groupId) => ["group", String(groupId), "pending-requests"],
  activity: (groupId, pageSize) => ["group", String(groupId), "activity", pageSize],
  latestActivity: (groupId) => ["group", String(groupId), "activity", "latest"],
};

// Cấu hình query dùng được cả trong useQuery lẫn queryClient.fetchQuery (ngoài component).
export const groupQueries = {
  mine: () => ({
    queryKey: groupKeys.mine(),
    queryFn: async () => toList((await groupApi.listMine())?.data),
  }),
  membership: () => ({
    queryKey: groupKeys.membership(),
    queryFn: async () => (await groupApi.getMembership())?.data ?? null,
  }),
  list: (params = {}) => ({
    queryKey: groupKeys.list(params),
    queryFn: async () => toList((params.status === "recruiting" ? await groupApi.listRecruiting() : await groupApi.list())?.data),
  }),
  detail: (groupId) => ({
    queryKey: groupKeys.detail(groupId),
    queryFn: async () => (await groupApi.getById(groupId))?.data ?? {},
    enabled: Boolean(groupId),
  }),
  members: (groupId) => ({
    queryKey: groupKeys.members(groupId),
    queryFn: async () => toList((await groupApi.listMembers(groupId))?.data),
    enabled: Boolean(groupId),
  }),
  project: (groupId) => ({
    queryKey: groupKeys.project(groupId),
    queryFn: async () => (await projectReportApi.getProject(groupId))?.data ?? null,
    enabled: Boolean(groupId),
  }),
  // Mục mới nhất của nhật ký hoạt động (null nếu chưa có).
  latestActivity: (groupId) => ({
    queryKey: groupKeys.latestActivity(groupId),
    queryFn: async () => toList((await groupApi.getActivity(groupId, { limit: 1 }))?.data)[0] ?? null,
    enabled: Boolean(groupId),
  }),
  pendingRequests: (groupId) => ({
    queryKey: groupKeys.pendingRequests(groupId),
    queryFn: async () => toList((await groupApi.listPendingRequests(groupId))?.data),
    enabled: Boolean(groupId),
  }),
};
