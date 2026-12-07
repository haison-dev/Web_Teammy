// Avatar dùng chung cho toàn ứng dụng: luôn hình tròn; không có ảnh thì hiện chữ cái đầu,
// màu nền cố định theo tênên cùng một người có cùng màu ở topbar, bài viết, nhóm, chat...
// size: "xs" | "sm" | "md" (mặc định) | "lg" | "xl", hoặc chuỗi class (ví dụ "h-7 w-7 text-[11px]") khi cần cỡ riêng.

const SIZES = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
  xl: "h-24 w-24 text-3xl",
};

const COLORS = [
  "bg-brand-500 text-white dark:bg-brand-500",
  "bg-violet-700 text-white dark:bg-violet-600",
  "bg-emerald-700 text-white dark:bg-emerald-600",
  "bg-amber-600 text-white dark:bg-amber-500",
  "bg-rose-700 text-white dark:bg-rose-600",
  "bg-cyan-700 text-white dark:bg-cyan-600",
];

// Chỉ lấy từ bắt đầu bằng chữ hoặc số, để "Hà Linh (mẫu)" ra "HL" thay vì "L(".
const getInitials = (name = "") =>
  String(name)
    .split(/\s+/)
    .filter((word) => /^[\p{L}\p{N}]/u.test(word))
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

const colorFor = (name = "") => COLORS[[...String(name)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length];

export default function Avatar({ name = "", url, size = "md", className = "" }) {
  const sizeClass = SIZES[size] || size;
  return url ? (
    <img src={url} alt={name} title={name} className={`${sizeClass} shrink-0 rounded-full object-cover ${className}`} />
  ) : (
    <span title={name} className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full font-bold ${colorFor(name)} ${className}`}>
      {getInitials(name)}
    </span>
  );
}
