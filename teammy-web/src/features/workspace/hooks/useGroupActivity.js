import { useEffect, useMemo } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { groupApi } from "@/features/groups/api/groupApi";
import { groupKeys } from "@/features/groups/api/groupQueries";
import { realtimeClient } from "@/shared/realtime/realtimeClient";
import { toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { useAuthStore } from "@/features/auth/store/authStore";

const PAGE_SIZE = 30;

/**
 * Nhật ký hoạt động của nhóm (TanStack Query, dạng nhiều trang): tải trang đầu, tải thêm các mục cũ hơn (before = createdAt
 * của mục cuối), nhận mục mới theo thời gian thực. Mục mới được chèn lên đầu mọi bộ đệm hoạt động của nhóm (bỏ trùng theo
 * activityId); kết nối realtime khôi phục thì tải lại để không sót mục.
 */
export const useGroupActivity = ({ groupId, enabled = true, pageSize = PAGE_SIZE }) => {
  const queryClient = useQueryClient();
  // Moderator và admin chỉ xem (không thuộc nhóm) nên hub không cho vào kênh realtime của nhóm.
  const isModerator = useAuthStore((state) => state.role === "moderator" || state.role === "admin");

  const query = useInfiniteQuery({
    queryKey: groupKeys.activity(groupId, pageSize),
    queryFn: async ({ pageParam }) =>
      toList((await groupApi.getActivity(groupId, pageParam ? { limit: pageSize, before: pageParam } : { limit: pageSize }))?.data),
    initialPageParam: null,
    getNextPageParam: (lastPage) => (lastPage.length >= pageSize ? lastPage[lastPage.length - 1]?.createdAt : undefined),
    enabled: Boolean(groupId) && enabled,
  });

  useEffect(() => {
    if (!groupId || !enabled || isModerator) return undefined;
    realtimeClient.joinGroup(groupId);
    const offCreated = realtimeClient.on("GroupActivityCreated", (activity) => {
      if (!activity || activity.groupId !== groupId) return;
      queryClient.setQueriesData({ queryKey: [...groupKeys.all(groupId), "activity"] }, (data) => {
        if (!data?.pages?.length) return data;
        if (data.pages.some((page) => page.some((item) => item.activityId === activity.activityId))) return data;
        return { ...data, pages: [[activity, ...data.pages[0]], ...data.pages.slice(1)] };
      });
    });
    const offReconnected = realtimeClient.on("Reconnected", () =>
      queryClient.invalidateQueries({ queryKey: [...groupKeys.all(groupId), "activity"] }),
    );
    return () => {
      offCreated();
      offReconnected();
      realtimeClient.leaveGroup(groupId);
    };
  }, [groupId, enabled, isModerator, queryClient]);

  // Gộp các trang, bỏ trùng (mục realtime có thể trùng với trang tải sau).
  const items = useMemo(() => {
    const seen = new Set();
    return (query.data?.pages || []).flat().filter((item) => {
      if (seen.has(item.activityId)) return false;
      seen.add(item.activityId);
      return true;
    });
  }, [query.data]);

  const errorText = query.error ? getErrorMessage(query.error) || "Không tải được nhật ký hoạt động." : "";

  return {
    items,
    loading: query.isLoading,
    loadingMore: query.isFetchingNextPage,
    hasMore: Boolean(query.hasNextPage),
    error: errorText,
    loadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
    },
  };
};
