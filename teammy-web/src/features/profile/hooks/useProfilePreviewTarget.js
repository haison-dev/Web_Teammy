import { useState } from "react";

// Người đang được xem nhanh hồ sơ trong `ProfilePreviewModal` (null khi đóng).
export function useProfilePreviewTarget() {
  const [target, setTarget] = useState(null);
  return {
    target,
    show: ({ userId, name, email, avatarUrl }) => setTarget({ userId, name, email, avatarUrl }),
    hide: () => setTarget(null),
  };
}
