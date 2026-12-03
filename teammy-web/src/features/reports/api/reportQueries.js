import { reportApi } from "@/features/reports/api/reportApi";
import { toList } from "@/shared/utils/collection";

export const reportKeys = {
  options: (params = {}) => ["reports", "options", params],
  activityLogs: (params = {}) => ["reports", "activity-logs", params],
};

export const reportQueries = {
  // { filter, metrics } của báo cáo theo học kỳ + chuyên ngành.
  options: (params = {}) => ({
    queryKey: reportKeys.options(params),
    queryFn: async () => (await reportApi.getOptions(params))?.data ?? {},
    enabled: Boolean(params.semesterId && params.majorId),
  }),
  activityLogs: (params = {}) => ({
    queryKey: reportKeys.activityLogs(params),
    queryFn: async () => toList((await reportApi.listActivityLogs(params))?.data),
  }),
};
