import { create } from "zustand";
import { getInvitationKey, toApplication } from "@/features/invitations/utils/invitationUtils";

const INITIAL_STATE = {
  pendingInvitations: [],
  applications: [],
};

const hasId = (invitation, invitationId) =>
  invitation.id === invitationId || invitation.invitationId === invitationId;

export const useInvitationStore = create((set) => ({
  ...INITIAL_STATE,

  setPendingInvitations: (invitations) => {
    const unique = new Map();
    invitations.forEach((invitation) => {
      const key = getInvitationKey(invitation);
      if (key && !unique.has(key)) unique.set(key, invitation);
    });
    set({ pendingInvitations: [...unique.values()] });
  },

  addPendingInvitation: (invitation) =>
    set((state) => {
      const key = getInvitationKey(invitation);
      const exists = state.pendingInvitations.some(
        (item) => getInvitationKey(item) === key,
      );
      return exists
        ? state
        : { pendingInvitations: [invitation, ...state.pendingInvitations] };
    }),

  removeInvitation: (invitationId) =>
    set((state) => ({
      pendingInvitations: state.pendingInvitations.filter(
        (item) => !hasId(item, invitationId),
      ),
    })),

  /** Thêm mới hoặc cập nhật đơn xin vào nhóm từ sự kiện PendingUpdated. */
  upsertApplications: ({ groupId, groupName, candidates = [] }) =>
    set((state) => {
      const byId = new Map(state.applications.map((item) => [item.id, item]));
      const added = [];
      candidates.forEach((candidate) => {
        if (!byId.has(candidate.id)) added.unshift(candidate.id);
        byId.set(candidate.id, toApplication(groupId, { groupName, ...candidate }));
      });
      const order = [...added, ...state.applications.map((item) => item.id)];
      return { applications: order.map((id) => byId.get(id)) };
    }),

  /** Bỏ đơn khỏi danh sách khi đã duyệt hoặc từ chối. */
  removeApplication: (applicationId) =>
    set((state) => ({ applications: state.applications.filter((item) => item.id !== applicationId) })),

  reset: () => set(INITIAL_STATE),
}));
