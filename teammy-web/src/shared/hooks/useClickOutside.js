import { useEffect, useRef } from "react";

/**
 * Gọi onOutside khi bấm chuột ra ngoài phần tử hoặc nhấn Esc (dùng cho menu thả xuống, popover).
 * Trả về ref để gắn vào phần tử bao ngoài. active=false thì không lắng nghe.
 */
export const useClickOutside = (onOutside, active = true) => {
  const ref = useRef(null);
  const handlerRef = useRef(onOutside);
  handlerRef.current = onOutside;

  useEffect(() => {
    if (!active) return undefined;
    const onPointer = (e) => {
      if (ref.current && !ref.current.contains(e.target)) handlerRef.current();
    };
    const onKey = (e) => e.key === "Escape" && handlerRef.current();
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [active]);

  return ref;
};
