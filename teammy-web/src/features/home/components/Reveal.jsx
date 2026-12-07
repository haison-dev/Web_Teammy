import { useInView } from "@/features/home/hooks/useInView";

// Hiện dần khi cuộn tới. Phần tử con chạy chuyển động riêng bằng group/reveal và data-visible,
// ví dụ thanh tiến độ: "scale-x-0 group-data-[visible=true]/reveal:scale-x-100". Không lồng Reveal vào nhau
// vì biến thể group khớp với mọi tổ tiên cùng tên.
const HIDDEN = {
  up: "translate-y-8 opacity-0",
  right: "translate-x-10 opacity-0",
  zoom: "scale-95 opacity-0",
};

export default function Reveal({ from = "up", delay = 0, className = "", children }) {
  const [ref, visible] = useInView();

  return (
    <div
      ref={ref}
      data-visible={visible}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={`group/reveal transition duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)] motion-reduce:transition-none ${visible ? "" : HIDDEN[from]} ${className}`}
    >
      {children}
    </div>
  );
}
