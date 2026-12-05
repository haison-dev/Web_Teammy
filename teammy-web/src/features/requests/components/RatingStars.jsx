import { Star } from "lucide-react";

export default function RatingStars({ value, size = 14 }) {
  if (!value) return null;
  return (
    <span className="flex items-center gap-0.5 text-amber-500" title={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= value ? "fill-current" : "text-ink-faint dark:text-ink-soft"} />
      ))}
    </span>
  );
}
