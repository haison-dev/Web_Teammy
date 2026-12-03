import { invitationApi } from "@/features/invitations/api/invitationApi";
import { normalizeInvitation } from "@/features/invitations/utils/invitationUtils";
import { toList } from "@/shared/utils/collection";

export const invitationKeys = {
  all: () => ["invitations"],
  pending: () => ["invitations", "pending"],
  mentor: (params = {}) => ["invitations", "mentor", params],
};

export const invitationQueries = {
  // Lời mời đang chờ của mình: mời trực tiếp + mời từ bài đăng hồ sơ, đã chuẩn hóa.
  pending: () => ({
    queryKey: invitationKeys.pending(),
    queryFn: async () => {
      const [direct, fromPosts] = await Promise.all([
        invitationApi.list({ status: "pending" }),
        invitationApi.listFromProfilePosts({ status: "pending" }),
      ]);
      return [
        ...toList(direct?.data).map((item) => normalizeInvitation({ ...item, type: "direct" })),
        ...toList(fromPosts?.data).map((item) =>
          normalizeInvitation({ ...item, type: "profile-post", invitedByName: item.leaderDisplayName || item.invitedByName }),
        ),
      ];
    },
  }),
};
