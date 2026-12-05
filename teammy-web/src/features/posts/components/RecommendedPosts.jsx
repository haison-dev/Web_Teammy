import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import PostCard from "@/features/posts/components/PostCard";
import MatchBadge from "@/features/matching/components/MatchBadge";
import { matchingQueries } from "@/features/matching/api/matchingQueries";

const PREVIEW_COUNT = 3;

// Bài tuyển phù hợp với kỹ năng của sinh viên chưa có nhóm. Không hiện khi chưa có gợi ý hoặc API từ chối (chưa có chuyên ngành...).
export default function RecommendedPosts({ forum, currentUserId }) {
  const [expanded, setExpanded] = useState(false);
  const recommended = useQuery({ ...matchingQueries.posts(), enabled: forum.canCreateProfilePost });
  const items = recommended.data ?? [];
  if (!forum.canCreateProfilePost || recommended.isError || items.length === 0) return null;
  const shown = expanded ? items : items.slice(0, PREVIEW_COUNT);

  return (
    <section className="card-raised mt-4 overflow-hidden" aria-label="Bài tuyển gợi ý cho bạn">
      <div className="flex items-center justify-between gap-3 bg-brand-50 px-5 py-3 sm:px-6 dark:bg-brand-500/15">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Sparkles size={16} aria-hidden="true" className="text-brand-600" /> Gợi ý cho bạn
        </h2>
        <p className="hidden text-xs text-ink-soft sm:block">Dựa trên kỹ năng và mức thành thạo trong hồ sơ của bạn.</p>
      </div>
      <div className="divide-y divide-line">
        {shown.map(({ post, match }) => (
          <div key={post.id}>
            <div className="px-5 pt-3 sm:px-6"><MatchBadge match={match} /></div>
            <PostCard post={post} forum={forum} currentUserId={currentUserId} />
          </div>
        ))}
      </div>
      {items.length > PREVIEW_COUNT && (
        <button type="button" onClick={() => setExpanded((value) => !value)} className="w-full border-t border-line px-5 py-2.5 text-sm font-semibold text-brand-700 hover:bg-sunken dark:text-brand-300">
          {expanded ? "Thu gọn" : `Xem thêm ${items.length - PREVIEW_COUNT} gợi ý`}
        </button>
      )}
    </section>
  );
}
