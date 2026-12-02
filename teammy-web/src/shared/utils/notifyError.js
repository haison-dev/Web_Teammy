import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { isValidationError } from "@/shared/hooks/useFormState";
import logger from "@/shared/utils/logger";

/**
 * Báo cho người dùng biết một thao tác thất bại, ưu tiên lý do do backend trả về.
 * Lỗi kiểm tra form đã hiện ngay tại ô nhập nên được bỏ qua.
 */
export const notifyError = (error, fallback) => {
  if (isValidationError(error)) return;
  logger.error(error);

  notify.error(
    "Hành động thất bại",
    getErrorMessage(error, fallback) ||
      "Vui lòng thử lại.",
  );
};
