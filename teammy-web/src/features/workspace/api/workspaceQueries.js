import { backlogApi } from "@/features/workspace/api/backlogApi";
import { milestoneApi } from "@/features/workspace/api/milestoneApi";
import { boardApi } from "@/features/workspace/api/boardApi";
import { projectReportApi } from "@/features/workspace/api/projectReportApi";
import { groupKeys } from "@/features/groups/api/groupQueries";
import { toList } from "@/shared/utils/collection";
import { parseListResponse } from "@/features/workspace/utils/taskListUtils";

// Mọi khóa nằm dưới ["group", id] để làm mới cả nhóm là làm mới luôn dữ liệu workspace.
export const workspaceKeys = {
  backlog: (groupId) => [...groupKeys.all(groupId), "backlog"],
  milestones: (groupId) => [...groupKeys.all(groupId), "milestones"],
  board: (groupId) => [...groupKeys.all(groupId), "board"],
  boardList: (groupId, params = {}) => [...groupKeys.all(groupId), "board", "list", params],
  files: (groupId) => [...groupKeys.all(groupId), "files"],
  taskFiles: (groupId, taskId) => [...groupKeys.all(groupId), "task", String(taskId), "files"],
  taskComments: (groupId, taskId) => [...groupKeys.all(groupId), "task", String(taskId), "comments"],
  performance: (groupId, params = {}) => [...groupKeys.all(groupId), "performance", params],
  overdueActions: (groupId, milestoneId) => [...groupKeys.all(groupId), "milestones", String(milestoneId), "overdue-actions"],
  timeline: (groupId, startDate, endDate) => [...groupKeys.all(groupId), "milestones", "timeline", startDate, endDate],
};

export const workspaceQueries = {
  backlog: (groupId) => ({
    queryKey: workspaceKeys.backlog(groupId),
    queryFn: async () => toList((await backlogApi.list(groupId))?.data),
    enabled: Boolean(groupId),
  }),
  milestones: (groupId) => ({
    queryKey: workspaceKeys.milestones(groupId),
    queryFn: async () => toList((await milestoneApi.list(groupId))?.data),
    enabled: Boolean(groupId),
  }),
  board: (groupId) => ({
    queryKey: workspaceKeys.board(groupId),
    queryFn: async () => (await boardApi.get(groupId))?.data ?? {},
    enabled: Boolean(groupId),
  }),
  boardList: (groupId, params = {}) => ({
    queryKey: workspaceKeys.boardList(groupId, params),
    // { items, total }: dạng danh sách có phân trang của bảng công việc.
    queryFn: async () => parseListResponse(await boardApi.get(groupId, params)),
    enabled: Boolean(groupId),
  }),
  files: (groupId) => ({
    queryKey: workspaceKeys.files(groupId),
    queryFn: async () => toList((await boardApi.listFiles(groupId))?.data),
    enabled: Boolean(groupId),
  }),
  taskFiles: (groupId, taskId) => ({
    queryKey: workspaceKeys.taskFiles(groupId, taskId),
    queryFn: async () => toList((await boardApi.listTaskFiles(groupId, taskId))?.data),
    enabled: Boolean(groupId && taskId),
  }),
  taskComments: (groupId, taskId) => ({
    queryKey: workspaceKeys.taskComments(groupId, taskId),
    queryFn: async () => toList((await boardApi.listTaskComments(groupId, taskId))?.data),
    enabled: Boolean(groupId && taskId),
  }),
  performance: (groupId, params = {}) => ({
    queryKey: workspaceKeys.performance(groupId, params),
    queryFn: async () => (await projectReportApi.getMemberPerformance(groupId, params))?.data ?? null,
    enabled: Boolean(groupId),
  }),
  timeline: (groupId, startDate, endDate) => ({
    queryKey: workspaceKeys.timeline(groupId, startDate, endDate),
    queryFn: async () => {
      const data = (await milestoneApi.getTimeline(groupId, startDate, endDate))?.data;
      return data?.milestones ?? toList(data);
    },
    enabled: Boolean(groupId),
  }),
  overdueActions: (groupId, milestoneId) => ({
    queryKey: workspaceKeys.overdueActions(groupId, milestoneId),
    queryFn: async () => (await milestoneApi.getOverdueActions(groupId, milestoneId))?.data ?? null,
    enabled: Boolean(groupId && milestoneId),
  }),
};
