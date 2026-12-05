import { Sparkles } from "lucide-react";
import Avatar from "@/shared/components/Avatar";
import MatchBadge from "@/features/matching/components/MatchBadge";
import ProfilePreviewModal from "@/features/profile/components/ProfilePreviewModal";
import { useProfilePreviewTarget } from "@/features/profile/hooks/useProfilePreviewTarget";
import { useCandidateSuggestions } from "@/features/groups/hooks/useCandidateSuggestions";

// Gợi ý ứng viên cho trưởng nhóm: sinh viên cùng chuyên ngành chưa có nhóm, xếp theo độ phù hợp với bài tuyển đang mở.
export default function CandidateSuggestions({ groupId }) {
  const suggestions = useCandidateSuggestions({ groupId, enabled: true });
  const preview = useProfilePreviewTarget();

  return (
    <section className="card-raised overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line bg-brand-50 px-6 py-3 dark:bg-brand-500/15">
        <Sparkles size={16} aria-hidden="true" className="text-brand-600" />
        <h2 className="font-display text-base font-bold text-ink">Gợi ý ứng viên</h2>
      </div>
      {suggestions.loading && <p role="status" className="px-6 py-4 text-sm text-ink-soft">Đang tìm ứng viên phù hợp…</p>}
      {suggestions.hint && <p className="px-6 py-4 text-sm text-ink-soft">{suggestions.hint}</p>}
      {!suggestions.loading && !suggestions.hint && suggestions.candidates.length === 0 && (
        <p className="px-6 py-4 text-sm text-ink-soft">Chưa có sinh viên chưa có nhóm phù hợp với bài tuyển hiện tại.</p>
      )}
      <ul className="divide-y divide-line">
        {suggestions.candidates.map((candidate) => (
          <li key={candidate.userId} className="flex flex-wrap items-center gap-3 px-6 py-3">
            <Avatar name={candidate.displayName} url={candidate.avatarUrl} size="md" />
            <div className="min-w-0 flex-1">
              <button type="button" className="truncate text-sm font-semibold text-ink hover:underline"
                onClick={() => preview.show({ userId: candidate.userId, name: candidate.displayName, avatarUrl: candidate.avatarUrl })}>
                {candidate.displayName}
              </button>
              <p className="truncate text-xs text-ink-faint">{candidate.desiredPositionName || "Chưa chọn vị trí mong muốn"}</p>
            </div>
            <MatchBadge match={candidate.match} />
            <button type="button" className="btn-outline px-3.5 py-1.5 text-sm" disabled={suggestions.invitingId === candidate.userId}
              onClick={() => suggestions.invite(candidate)}>
              Mời vào nhóm
            </button>
          </li>
        ))}
      </ul>
      <ProfilePreviewModal open={Boolean(preview.target)} userId={preview.target?.userId} fallback={preview.target ?? {}} onClose={preview.hide} />
    </section>
  );
}
