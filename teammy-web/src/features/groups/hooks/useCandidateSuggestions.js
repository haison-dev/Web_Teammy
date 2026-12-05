import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys } from "@/features/groups/api/groupQueries";
import { matchingQueries } from "@/features/matching/api/matchingQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

/**
 * Gợi ý sinh viên chưa có nhóm phù hợp với bài tuyển đang mở của nhóm (chỉ trưởng nhóm).
 * `hint` có giá trị khi chưa thể gợi ý (chưa có bài tuyển, bài chưa khai báo kỹ năng...).
 */
export const useCandidateSuggestions = ({ groupId, enabled }) => {
  const client = useQueryClient();
  const [invitingId, setInvitingId] = useState(null);
  const query = useQuery({ ...matchingQueries.candidates(groupId), enabled: Boolean(groupId) && enabled, retry: false });

  const invite = async (candidate) => {
    setInvitingId(candidate.userId);
    try {
      await groupApi.inviteMember(groupId, { userId: candidate.userId });
      notify.success("Đã gửi lời mời", `Đã mời ${candidate.displayName} vào nhóm.`);
      await client.invalidateQueries({ queryKey: groupKeys.all(groupId) });
    } catch (error) {
      notifyError(error, "Không thể gửi lời mời.");
    } finally {
      setInvitingId(null);
    }
  };

  return {
    candidates: query.data?.items ?? [],
    loading: query.isLoading,
    hint: query.isError ? getErrorMessage(query.error, "Chưa thể gợi ý ứng viên.") : null,
    invitingId,
    invite,
  };
};
