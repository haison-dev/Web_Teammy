import { httpClient } from "@/shared/api/httpClient";

export const todoApi = {
  /** Việc cần làm của người đang đăng nhập: [{ kind, priority, title, detail, groupId, groupName, refId, dueAt, count }]. */
  list: () => httpClient.get("/todos"),
};
