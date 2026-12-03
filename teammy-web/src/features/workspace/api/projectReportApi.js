import { httpClient } from "@/shared/api/httpClient";

export const projectReportApi = {
  getProject: (groupId, params) =>
    httpClient.get(`/groups/${groupId}/tracking/reports/project`, { params }),
  // Đánh giá thành viên; params: from, to (YYYY-MM-DD), bỏ trống thì tính toàn bộ.
  getMemberPerformance: (groupId, params) =>
    httpClient.get(`/groups/${groupId}/tracking/performance`, { params }),
};
