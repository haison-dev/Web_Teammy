import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/features/home/utils/motionUtils";

/**
 * Báo phần tử đã cuộn vào màn hình (chỉ một lần, không ẩn lại khi cuộn ngược) cho hiệu ứng hiện dần của trang chủ.
 * Giảm chuyển động hoặc trình duyệt không có IntersectionObserver thì coi như đã thấy ngay để nội dung không bị ẩn.
 */
export const useInView = ({ threshold = 0.15, rootMargin = "0px 0px -8% 0px" } = {}) => {
  const ref = useRef(null);
  const [inView, setInView] = useState(() => prefersReducedMotion() || typeof IntersectionObserver === "undefined");

  useEffect(() => {
    const node = ref.current;
    if (inView || !node) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setInView(true);
        observer.disconnect();
      },
      { threshold, rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, threshold, rootMargin]);

  return [ref, inView];
};
