import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "kanban_zoom";
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 1.5;
const STEP = 0.1;
// Thành phần bấm được hoặc kéo thả được: nhấn vào đó thì không kéo để di chuyển bảng.
const INTERACTIVE = "article, button, a, input, textarea, select, label, [role='button'], [contenteditable='true']";

const clamp = (value) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));
const readZoom = () => {
  try {
    const value = Number(localStorage.getItem(STORAGE_KEY));
    return value ? clamp(value) : 1;
  } catch {
    return 1;
  }
};

/**
 * Bảng kanban dạng canvas: phóng to / thu nhỏ (CSS zoom, nhớ trong localStorage), "Vừa khung" để mọi cột lọt vào chiều ngang,
 * Ctrl/⌘ + lăn chuột để zoom, nhấn giữ vùng trống rồi kéo để di chuyển, và chế độ toàn màn hình.
 *
 * Dùng CSS zoom thay cho transform: scale để vị trí con trỏ khi kéo thả thẻ (dnd-kit) vẫn khớp.
 * Gắn viewportRef vào khung cuộn, contentRef vào hàng cột bên trong; contentStyle cho hàng cột.
 */
export const useBoardCanvas = () => {
  const viewportRef = useRef(null);
  const contentRef = useRef(null);
  const panRef = useRef(null);
  const [zoom, setZoomState] = useState(readZoom);
  const [panning, setPanning] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const setZoom = useCallback((next) => {
    setZoomState((prev) => {
      const value = clamp(typeof next === "function" ? next(prev) : next);
      try {
        localStorage.setItem(STORAGE_KEY, String(value));
      } catch {
        // Không lưu được thì lần sau về 100%.
      }
      return value;
    });
  }, []);

  /** Thu nhỏ để toàn bộ cột vừa chiều ngang khung nhìn (không phóng to quá 100%). */
  const fitToWidth = useCallback(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;
    // scrollWidth tính theo kích thước chưa zoom của nội dung.
    const natural = content.scrollWidth;
    if (!natural) return;
    setZoom(Math.min(1, (viewport.clientWidth - 16) / natural));
  }, [setZoom]);

  // Ctrl/⌘ + lăn chuột: zoom. Phải là listener không passive để chặn zoom của trình duyệt.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;
    const onWheel = (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setZoom((z) => z + (event.deltaY < 0 ? STEP : -STEP));
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [setZoom]);

  // Esc thoát toàn màn hình.
  useEffect(() => {
    if (!fullscreen) return undefined;
    const onKey = (event) => event.key === "Escape" && setFullscreen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  // Kéo vùng trống để di chuyển bảng (như canvas).
  const onPointerDown = (event) => {
    if (event.button !== 0 || event.target.closest(INTERACTIVE)) return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    panRef.current = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop, id: event.pointerId };
    viewport.setPointerCapture?.(event.pointerId);
    setPanning(true);
  };
  const onPointerMove = (event) => {
    const start = panRef.current;
    const viewport = viewportRef.current;
    if (!start || !viewport) return;
    viewport.scrollLeft = start.left - (event.clientX - start.x);
    viewport.scrollTop = start.top - (event.clientY - start.y);
  };
  const endPan = (event) => {
    if (!panRef.current) return;
    viewportRef.current?.releasePointerCapture?.(panRef.current.id ?? event.pointerId);
    panRef.current = null;
    setPanning(false);
  };

  return {
    viewportRef,
    contentRef,
    zoom,
    zoomPercent: Math.round(zoom * 100),
    zoomIn: () => setZoom((z) => z + STEP),
    zoomOut: () => setZoom((z) => z - STEP),
    resetZoom: () => setZoom(1),
    fitToWidth,
    canZoomIn: zoom < MAX_ZOOM,
    canZoomOut: zoom > MIN_ZOOM,
    fullscreen,
    toggleFullscreen: () => setFullscreen((v) => !v),
    panning,
    viewportHandlers: { onPointerDown, onPointerMove, onPointerUp: endPan, onPointerCancel: endPan },
    contentStyle: { zoom },
  };
};
