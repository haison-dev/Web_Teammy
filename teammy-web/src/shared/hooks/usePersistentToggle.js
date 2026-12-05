import { useCallback, useState } from "react";

// Bật/tắt (mở rộng/thu gọn) có nhớ lựa chọn của người dùng trên trình duyệt. Lỗi localStorage (chế độ riêng tư) thì chỉ giữ trong phiên.
export function usePersistentToggle(storageKey, defaultValue = true) {
  const [value, setValue] = useState(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      return saved === null ? defaultValue : saved === "1";
    } catch {
      return defaultValue;
    }
  });

  const toggle = useCallback(() => {
    setValue((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(storageKey, next ? "1" : "0");
      } catch {
        // Không lưu được thì bỏ qua, trạng thái vẫn đổi trong phiên.
      }
      return next;
    });
  }, [storageKey]);

  return [value, toggle];
}
