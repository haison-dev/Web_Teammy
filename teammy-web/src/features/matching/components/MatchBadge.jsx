import Badge from "@/shared/components/ui/Badge";
import { matchTone } from "@/features/matching/utils/skillLevels";

// Nhãn "Phù hợp 82%" kèm chú thích kỹ năng khớp, còn thiếu và chưa đánh giá cấp độ. Ẩn khi API không trả chỉ số.
export default function MatchBadge({ match, className = "" }) {
  if (!match || match.matchPercent == null) return null;
  const parts = [
    match.matchedSkills?.length ? `Khớp: ${match.matchedSkills.join(", ")}` : null,
    match.missingSkills?.length ? `Còn thiếu: ${match.missingSkills.join(", ")}` : null,
    match.unratedSkills?.length ? `Chưa đánh giá cấp độ: ${match.unratedSkills.join(", ")}` : null,
  ].filter(Boolean);
  return (
    <span title={parts.join("\n")} className={className}>
      <Badge tone={matchTone(match.matchPercent)}>Phù hợp {match.matchPercent}%</Badge>
    </span>
  );
}
