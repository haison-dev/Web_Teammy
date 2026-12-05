import { useQuery } from "@tanstack/react-query";
import { requestApi } from "@/features/requests/api/requestApi";
import { requestQueries } from "@/features/requests/api/requestQueries";
import { findPendingSubmission } from "@/features/requests/utils/requestUtils";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { downloadBlob } from "@/shared/utils/fileUtils";
import { notifyError } from "@/shared/utils/notifyError";
import logger from "@/shared/utils/logger";

/** Chi tiết một yêu cầu: các lần nộp theo thứ tự, lần nộp đang chờ duyệt và tải tệp đính kèm. */
export const useRequestDetail = (groupId, requestId) => {
  const query = useQuery(requestQueries.detail(groupId, requestId));
  useQueryError(query.error, (error) => logger.error("Không tải được chi tiết yêu cầu:", error));

  const downloadFile = async (file) => {
    try {
      downloadBlob(await requestApi.downloadFile(file.downloadPath), file.fileName);
    } catch (error) {
      notifyError(error, "Tải tệp thất bại");
    }
  };

  const submissions = query.data?.submissions ?? [];
  return {
    loading: query.isLoading,
    request: query.data?.request ?? null,
    submissions,
    pending: findPendingSubmission([...submissions].reverse()),
    downloadFile,
  };
};
