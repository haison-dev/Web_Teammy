import { useState } from "react";
import { notify } from "@/shared/feedback/feedbackStore";
import { MAX_FILES, MAX_FILE_SIZE } from "@/shared/utils/fileUtils";

/** Danh sách tệp chờ tải lên: chặn tệp quá 10 MB và quá số tệp mỗi lần nộp (khớp UploadRules của backend). */
export const useFilePicker = () => {
  const [files, setFiles] = useState([]);

  const addFiles = (fileList) => {
    const picked = Array.from(fileList || []);
    const tooBig = picked.find((file) => file.size > MAX_FILE_SIZE);
    if (tooBig) return notify.warning("Tệp quá lớn", `"${tooBig.name}" vượt quá 10 MB.`);
    if (files.length + picked.length > MAX_FILES) return notify.warning("Quá nhiều tệp", `Mỗi lần nộp tối đa ${MAX_FILES} tệp.`);
    setFiles((current) => [...current, ...picked]);
  };

  const removeFile = (index) => setFiles((current) => current.filter((_, i) => i !== index));

  return { files, addFiles, removeFile, reset: () => setFiles([]) };
};
