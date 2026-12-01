// Lưu tệp nhận từ httpClient.download. Tên tệp của máy chủ được ưu tiên hơn tên dự phòng.
export function downloadBlob({ blob, fileName }, fallbackName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
