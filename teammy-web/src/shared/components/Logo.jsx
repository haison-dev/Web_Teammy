// Logo chữ Teammy (public/teammy-logo.png, chữ đen trên nền trắng, có lề rộng).
// object-cover cắt bớt lề. tone="dark": chữ đen trên nền sáng, tự đảo thành chữ trắng ở theme tối.
// tone="light": luôn là chữ trắng (dùng trên nền tối như topbar).
export default function Logo({ className = "h-7 w-28", tone = "dark" }) {
  const blend = tone === "light" ? "invert mix-blend-screen" : "mix-blend-multiply dark:invert dark:mix-blend-screen";
  return <img src="/teammy-logo.png" alt="Teammy" className={`${className} object-cover ${blend}`} />;
}
