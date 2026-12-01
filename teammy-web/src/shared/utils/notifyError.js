import { notification } from "antd";
import { getErrorMessage } from "@/shared/api/apiError";
import { getTranslation } from "@/shared/i18n/translations";
import { useLanguageStore } from "@/shared/stores/languageStore";
import logger from "@/shared/utils/logger";

/**
 * Báo cho người dùng biết một thao tác thất bại, ưu tiên lý do do backend trả về.
 * Lỗi kiểm tra form của antd đã hiện ngay tại ô nhập nên được bỏ qua.
 */
export const notifyError = (error, fallback) => {
  if (error?.errorFields) return;
  logger.error(error);

  const { language } = useLanguageStore.getState();
  notification.error({
    message: getTranslation("actionFailed", language) || "Action failed",
    description:
      getErrorMessage(error, fallback) ||
      getTranslation("pleaseTryAgain", language) ||
      "Please try again.",
  });
};
