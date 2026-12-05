// Logo chữ Teammy (public/teammy-logo.png): ảnh đã cắt sát chữ, nền trong suốt, chữ đen, rộng 800px để rõ nét trên màn hình sắc nét.
// Chỉ cần đặt chiều cao (ví dụ "h-9"), chiều rộng tự theo tỉ lệ.
// tone="dark": chữ đen trên nền sáng, tự đảo thành chữ trắng ở theme tối.
// tone="light": luôn là chữ trắng (dùng trên nền tối).
export default function Logo({ className = "h-9", tone = "dark" }) {
  const color = tone === "light" ? "invert" : "dark:invert";
  return <img src="/teammy-logo.png" alt="Teammy" width="800" height="201" className={`${className} w-auto ${color}`} />;
}
