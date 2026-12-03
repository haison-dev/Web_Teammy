import axios from "axios";
import { API_BASE_URL } from "@/shared/config/env";
import { ApiError, API_RESULT } from "./apiError";

/**
 * Cửa duy nhất để gọi backend.
 *
 * - get/post/put/patch/delete trả đúng ResponseData: { result, data, data2nd, error }.
 * - download trả { blob, fileName } vì tệp không được bọc ResponseData.
 * - Mọi thất bại đều ném ApiError. Việc hiển thị lỗi do nơi gọi quyết định.
 */
const instance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 300000,
  // Phiên đăng nhập là cookie HttpOnly do backend đặt, nên phải gửi kèm cookie ở mọi request.
  withCredentials: true,
  // Header tùy chỉnh để backend chặn CSRF: form của trang lạ không thể gắn header này.
  headers: { "X-Requested-With": "XMLHttpRequest" },
});

// Phiên đăng nhập được gắn lúc khởi động app, để tầng shared không phụ thuộc vào feature auth.
let session = {
  onUnauthorized: () => {},
  onPasswordChangeRequired: () => {},
};

export const configureHttpClient = (handlers) => {
  session = { ...session, ...handlers };
};

const isResponseData = (body) =>
  body !== null && typeof body === "object" && "result" in body && "error" in body;

// Khi tải tệp bị lỗi, ResponseData nằm trong Blob nên phải đọc ra trước.
const readBody = async (body) => {
  if (!(body instanceof Blob)) return body;
  try {
    return JSON.parse(await body.text());
  } catch {
    return null;
  }
};

const toApiError = async (error) => {
  const status = error.response?.status ?? 0;
  const body = await readBody(error.response?.data);
  const wrapped = isResponseData(body);

  return new ApiError({
    message: wrapped ? body.error?.message : "",
    status,
    result: wrapped ? body.result : API_RESULT.SYSTEM_ERROR,
    reason: wrapped ? body.error?.reason : null,
    cause: error,
  });
};

const send = async (config) => {
  try {
    return await instance.request(config);
  } catch (error) {
    const apiError = await toApiError(error);

    // Đăng nhập sai cũng trả 401: để trang đăng nhập tự báo lỗi.
    if (apiError.status === 401 && !config.skipAuthRedirect) {
      session.onUnauthorized();
    } else if (apiError.status === 403 && apiError.reason === "PASSWORD_CHANGE_REQUIRED") {
      session.onPasswordChangeRequired();
    }
    throw apiError;
  }
};

const requestJson = async (config) => {
  const { status, data: body } = await send(config);

  if (!isResponseData(body)) {
    throw new ApiError({ status });
  }
  // Giao diện xác định thành công dựa vào "result", không suy ra từ "data".
  if (body.result !== API_RESULT.SUCCEEDED) {
    throw new ApiError({ message: body.error?.message, status, result: body.result });
  }
  return body;
};

// Bỏ các tham số rỗng để không gửi chuỗi "undefined" hoặc "null" lên API; mã hóa khoảng trắng thành %20.
const serializeParams = (params) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.append(key, value);
    }
  });
  return search.toString().replace(/\+/g, "%20");
};

const withParams = (config) => ({ paramsSerializer: serializeParams, ...config });

const readFileName = (disposition = "") => {
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
  if (encoded) return decodeURIComponent(encoded);
  return /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? null;
};

export const httpClient = {
  get: (url, config = {}) => requestJson(withParams({ ...config, method: "get", url })),
  post: (url, body, config = {}) => requestJson({ ...config, method: "post", url, data: body }),
  put: (url, body, config = {}) => requestJson({ ...config, method: "put", url, data: body }),
  patch: (url, body, config = {}) => requestJson({ ...config, method: "patch", url, data: body }),
  delete: (url, config = {}) => requestJson(withParams({ ...config, method: "delete", url })),

  async download(url, { method = "get", body, ...config } = {}) {
    const response = await send(
      withParams({ ...config, method, url, data: body, responseType: "blob" }),
    );
    return {
      blob: response.data,
      fileName: readFileName(response.headers["content-disposition"]),
    };
  },
};

/** Tạo FormData cho các API nhận một tệp. */
export const toFileForm = (file) => {
  const form = new FormData();
  form.append("file", file);
  return form;
};
