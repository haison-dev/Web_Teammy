import { useCallback, useEffect } from "react";
import { postKeys } from "@/features/posts/api/postQueries";
import { useRealtimeEvent } from "@/shared/realtime/useRealtime";
import { realtimeClient } from "@/shared/realtime/realtimeClient";

export function useForumRealtime(queryClient) {
  // Sửa một bài trong mọi bộ đệm danh sách / kết quả tìm kiếm.
  const updatePostEverywhere = useCallback(
    (postId, update) =>
      queryClient.setQueriesData({ queryKey: postKeys.all() }, (posts) =>
        Array.isArray(posts) ? posts.map((post) => (post?.id === postId ? update(post) : post)) : posts,
      ),
    [queryClient],
  );

  useRealtimeEvent(
    "InvitationCreated",
    useCallback(
      (payload) => {
        if (payload.type === "profile_post" && payload.postId) {
          updatePostEverywhere(payload.postId, (post) => ({ ...post, hasApplied: true, myApplicationStatus: "pending" }));
        }
      },
      [updatePostEverywhere],
    ),
  );
  useRealtimeEvent(
    "InvitationStatusChanged",
    useCallback(
      (payload) => {
        if (payload.postId) updatePostEverywhere(payload.postId, (post) => ({ ...post, myApplicationStatus: payload.status }));
      },
      [updatePostEverywhere],
    ),
  );

  // Tự tải lại danh sách khi có bài thay đổi, kể cả thao tác từ tab khác của cùng tài khoản.
  // Kết quả tìm kiếm nằm ở bộ đệm riêng nên không bị đè.
  useEffect(() => {
    let timer = null;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => queryClient.invalidateQueries({ queryKey: postKeys.all() }), 600);
    };
    realtimeClient.joinForum();
    const offChanged = realtimeClient.on("ForumChanged", refresh);
    const offReconnected = realtimeClient.on("Reconnected", refresh);
    return () => {
      clearTimeout(timer);
      offChanged();
      offReconnected();
      realtimeClient.leaveForum();
    };
  }, [queryClient]);

  return updatePostEverywhere;
}
