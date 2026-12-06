import { useEffect, useState } from "react";

const DRAG_THRESHOLD = 4; // px: nhỏ hơn thì coi là bấm chuột, không phải kéo
const FRICTION = 0.94; // hệ số giảm tốc mỗi khung hình khi thả chuột
const MIN_VELOCITY = 0.02; // px/ms: dưới mức này thì dừng quán tính

/**
 * Giữ chuột kéo ngang để cuộn một vùng, thả ra thì trôi tiếp rồi dừng dần.
 * Dùng: const { ref, element } = useDragScroll(); <div ref={ref} className="overflow-x-auto cursor-grab">.
 * `element` là vùng cuộn (null khi chưa gắn) để cuộn tới vị trí khác. Chỉ áp dụng cho chuột; màn cảm ứng đã tự cuộn.
 * Kéo xong không kích hoạt thao tác bấm của phần tử bên dưới.
 */
export const useDragScroll = () => {
  const [element, setElement] = useState(null);

  useEffect(() => {
    if (!element) return undefined;
    let startX = 0;
    let startScroll = 0;
    let lastX = 0;
    let lastTime = 0;
    let velocity = 0;
    let moved = false;
    let frame = 0;

    const glide = () => {
      element.scrollLeft += velocity * 16;
      velocity *= FRICTION;
      if (Math.abs(velocity) > MIN_VELOCITY) frame = requestAnimationFrame(glide);
    };

    const onMove = (event) => {
      const dx = event.clientX - startX;
      if (!moved && Math.abs(dx) < DRAG_THRESHOLD) return;
      if (!moved) {
        moved = true;
        element.style.cursor = "grabbing";
        element.style.userSelect = "none";
      }
      element.scrollLeft = startScroll - dx;
      const now = performance.now();
      const dt = now - lastTime;
      if (dt > 0) velocity = 0.7 * velocity + 0.3 * ((lastX - event.clientX) / dt);
      lastX = event.clientX;
      lastTime = now;
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      element.style.cursor = "";
      element.style.userSelect = "";
      if (!moved) return;
      // Chặn cú "click" sinh ra khi thả chuột sau khi kéo.
      const swallowClick = (event) => event.stopPropagation();
      element.addEventListener("click", swallowClick, { capture: true, once: true });
      setTimeout(() => element.removeEventListener("click", swallowClick, { capture: true }), 0);
      // Dừng hẳn nếu giữ chuột đứng yên trước khi thả.
      if (performance.now() - lastTime > 80) velocity = 0;
      if (Math.abs(velocity) > MIN_VELOCITY) frame = requestAnimationFrame(glide);
    };

    const onDown = (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      cancelAnimationFrame(frame);
      startX = lastX = event.clientX;
      startScroll = element.scrollLeft;
      lastTime = performance.now();
      velocity = 0;
      moved = false;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };

    const noNativeDrag = (event) => event.preventDefault(); // ảnh avatar không bị kéo như tệp
    element.addEventListener("pointerdown", onDown);
    element.addEventListener("dragstart", noNativeDrag);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("dragstart", noNativeDrag);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [element]);

  return { ref: setElement, element };
};
