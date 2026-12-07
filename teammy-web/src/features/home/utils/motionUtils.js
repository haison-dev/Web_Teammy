// Người dùng bật "giảm chuyển động" trong hệ điều hành thì trang chủ hiện nội dung ngay, không chạy hiệu ứng cuộn.
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
