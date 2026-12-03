import { recruitmentPostApi } from "@/features/posts/api/recruitmentPostApi";
import { profilePostApi } from "@/features/posts/api/profilePostApi";
import { toList } from "@/shared/utils/collection";

export const postKeys = {
  all: () => ["posts"],
  // Mọi bài (bài tuyển của nhóm + bài giới thiệu cá nhân).
  list: () => ["posts", "list"],
  search: (tab, params = {}) => ["posts", "search", tab, params],
  detail: (kind, postId) => ["posts", "detail", kind, String(postId)],
};

export const postQueries = {
  list: () => ({
    queryKey: postKeys.list(),
    queryFn: async () => {
      const [groupRes, individualRes] = await Promise.all([recruitmentPostApi.list(), profilePostApi.list()]);
      return [
        ...toList(groupRes?.data).filter((x) => x?.type === "group_hiring"),
        ...toList(individualRes?.data).filter((x) => x?.type === "individual"),
      ];
    },
  }),
  recruitmentDetail: (postId) => ({
    queryKey: postKeys.detail("recruitment", postId),
    queryFn: async () => (await recruitmentPostApi.getById(postId))?.data ?? null,
    enabled: Boolean(postId),
  }),
  // Tìm theo kỹ năng trên máy chủ, theo tab: "groups" (bài tuyển) | "individuals" (bài cá nhân).
  search: (tab, params = {}) => ({
    queryKey: postKeys.search(tab, params),
    queryFn: async () => {
      const res = tab === "groups" ? await recruitmentPostApi.list(params) : await profilePostApi.list(params);
      const type = tab === "groups" ? "group_hiring" : "individual";
      return toList(res?.data).filter((x) => x?.type === type);
    },
  }),
};
