import { moderationApi } from "@/features/posts/api/moderationApi";
import { toList } from "@/shared/utils/collection";

// Khóa query của kiểm duyệt diễn đàn. Mọi khóa nằm dưới ["moderation"] để invalidate một lần.
export const moderationKeys = {
  all: () => ["moderation"],
  reports: (params) => (params ? ["moderation", "reports", params] : ["moderation", "reports"]),
  sanctions: (userId) => ["moderation", "sanctions", String(userId)],
  terms: () => ["moderation", "terms"],
  removal: (postId) => ["moderation", "removal", String(postId)],
};

export const moderationQueries = {
  // params: { status, source, repeatOnly, page, userId }; bỏ trống status/source nghĩa là tất cả.
  reports: (params) => ({
    queryKey: moderationKeys.reports(params),
    queryFn: async () =>
      toList((await moderationApi.list({ ...params, status: params.status || undefined, source: params.source || undefined }))?.data),
  }),
  sanctions: (userId) => ({
    queryKey: moderationKeys.sanctions(userId),
    queryFn: async () => toList((await moderationApi.sanctions(userId))?.data),
    enabled: Boolean(userId),
  }),
  terms: () => ({
    queryKey: moderationKeys.terms(),
    queryFn: async () => toList((await moderationApi.terms())?.data),
  }),
  // Lý do gỡ bài: chỉ chủ bài xem được khi bài đã bị gỡ.
  removal: (postId) => ({
    queryKey: moderationKeys.removal(postId),
    queryFn: async () => (await moderationApi.removalReason(postId))?.data ?? null,
  }),
};
