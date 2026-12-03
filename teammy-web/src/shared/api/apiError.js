// Giá trị của trường "result" trong ResponseData mà backend trả về.
export const API_RESULT = Object.freeze({
  SUCCEEDED: 1,
  REJECTED: 0,
  SYSTEM_ERROR: -1,
});

/** Lỗi duy nhất mà tầng API ném ra. */
export class ApiError extends Error {
  constructor({ message = "", status = 0, result = API_RESULT.SYSTEM_ERROR, reason = null, cause } = {}) {
    super(message, { cause });
    this.name = "ApiError";
    /** Mã HTTP. Bằng 0 khi không nhận được phản hồi từ máy chủ. */
    this.status = status;
    this.result = result;
    this.reason = reason;
  }
}

/**
 * Lấy thông báo để hiển thị cho người dùng. Chỉ thông báo do backend trả về mới được hiển thị;
 * lỗi mạng và lỗi lập trình dùng câu dự phòng của màn hình.
 */
export const getErrorMessage = (error, fallback = "") =>
  (error instanceof ApiError && error.message) || fallback;
