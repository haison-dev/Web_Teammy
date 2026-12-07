import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/features/home/utils/motionUtils";

/**
 * Ghi tiến độ cuộn qua phần tử vào biến CSS --progress (0 → 1) để CSS tự vẽ chuyển động mà React không phải render lại.
 * anchor là đường mốc trên màn hình (0 = mép trên, 1 = mép dưới): --progress = 0 khi mép trên phần tử chạm đường mốc,
 * = 1 khi mép dưới chạm đường mốc. Giảm chuyển động thì không ghi gì, CSS dùng giá trị mặc định trong var(--progress, x).
 */
export const useScrollProgress = (anchor = 0.5) => {
  const ref = useRef(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion()) return undefined;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = node.getBoundingClientRect();
      const progress = (window.innerHeight * anchor - rect.top) / (rect.height || 1);
      node.style.setProperty("--progress", Math.min(1, Math.max(0, progress)).toFixed(3));
    };
    // Gộp các sự kiện cuộn trong cùng một khung hình để chỉ tính lại một lần.
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [anchor]);

  return ref;
};
