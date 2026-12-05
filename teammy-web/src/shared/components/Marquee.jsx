// Dải chữ chạy liên tục. Nội dung được lặp 2 lần để vòng chạy liền mạch (keyframes dịch -50%).
// Dừng khi rê chuột và khi người dùng bật "giảm chuyển động".
export default function Marquee({ items, reverse = false, className = "", itemClassName = "", separator = "✦" }) {
  const track = [...items, ...items];
  return (
    <div className={`group overflow-hidden ${className}`}>
      <div
        className={`flex w-max ${reverse ? "animate-marquee-reverse" : "animate-marquee"} group-hover:[animation-play-state:paused] motion-reduce:animate-none`}
      >
        {track.map((item, i) => (
          <span key={i} aria-hidden={i >= items.length} className={`flex shrink-0 items-center ${itemClassName}`}>
            {item}
            <span className="mx-8 opacity-40">{separator}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
