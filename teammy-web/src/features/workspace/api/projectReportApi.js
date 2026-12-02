import { httpClient } from "@/shared/api/httpClient";

export const projectReportApi = {
  getProject: (groupId, params) =>
    httpClient.get(`/groups/${groupId}/tracking/reports/project`, { params }),
  getContributionScores: (groupId, params) =>
    httpClient.get(`/groups/${groupId}/tracking/scores`, { params }),
};
