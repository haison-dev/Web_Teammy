import { httpClient } from "@/shared/api/httpClient";

export const networkOutageApi = {
  record: (userId, { outageId, disconnectedAt, reconnectedAt }, signal) =>
    httpClient.put(`/network-outages/${outageId}`, { userId, disconnectedAt, reconnectedAt }, {
      signal, timeout: 10000, skipAuthRedirect: true,
    }),
};
