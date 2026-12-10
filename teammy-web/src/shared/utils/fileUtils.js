// Giới hạn tải lên, khớp UploadRules của backend.
export const MAX_FILES = 5;
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

export const formatFileSize = (bytes) => {
  if (!bytes) return "0 KB";
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

// Lưu tệp được đóng gói trong data2nd của phản hồi tạo tài khoản.
export function downloadCredentialFile(file) {
  if (!file?.content) return;
  const bytes = Uint8Array.from(atob(file.content), (char) => char.charCodeAt(0));
  const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  downloadBlob({ blob, fileName: file.fileName }, "mat-khau-tam.xlsx");
}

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
