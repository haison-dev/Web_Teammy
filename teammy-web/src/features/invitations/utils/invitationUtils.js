/** Khóa dùng để nhận ra hai bản ghi của cùng một lời mời. */
export const getInvitationKey = (invitation = {}) => {
  const { postId, groupId, candidateId, invitationId, id } = invitation;
  if (postId && candidateId) return `${postId}-${candidateId}`;
  if (groupId && candidateId) return `${groupId}-${candidateId}`;
  return invitationId || id || candidateId || groupId;
};

// API và SignalR đặt tên người mời bằng nhiều trường khác nhau.
const getInviterName = (invitation) =>
  invitation.invitedByName ||
  invitation.invitedBy ||
  invitation.leaderDisplayName ||
  invitation.leaderName ||
  invitation.senderName ||
  invitation.senderDisplayName ||
  invitation.inviterName ||
  invitation.inviterDisplayName;

export const normalizeInvitation = (invitation) => {
  const id =
    invitation.invitationId ||
    invitation.id ||
    getInvitationKey(invitation) ||
    `inv-${Date.now()}`;
  const inviterName = getInviterName(invitation);

  return {
    id,
    invitationId: id,
    groupId: invitation.groupId,
    groupName: invitation.groupName,
    postId: invitation.postId,
    candidateId: invitation.candidateId,
    postTitle: invitation.postTitle,
    invitedBy: inviterName,
    invitedByName: inviterName,
    invitedByAvatar: invitation.invitedByAvatar || invitation.inviterAvatar,
    type: invitation.type || (invitation.postId ? "profile-post" : "direct"),
    status: invitation.status || "pending",
    createdAt: invitation.createdAt || new Date().toISOString(),
  };
};

export const toApplication = (groupId, candidate) => ({
  id: candidate.id,
  groupId,
  userId: candidate.userId,
  userName: candidate.userName,
  userEmail: candidate.userEmail,
  userAvatar: candidate.userAvatar,
  status: candidate.status || "pending",
  appliedAt: candidate.appliedAt || new Date().toISOString(),
  skills: candidate.skills || [],
  major: candidate.major,
  message: candidate.message || "",
  groupName: candidate.groupName || "",
});
