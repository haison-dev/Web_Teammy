import { useId, useState } from "react";

/** Trạng thái đóng/mở của một khung HDSD (shared/components/ui/Guide.jsx). */
export const useGuide = (defaultOpen = false) => {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return { open, panelId, toggle: () => setOpen((v) => !v), close: () => setOpen(false) };
};
