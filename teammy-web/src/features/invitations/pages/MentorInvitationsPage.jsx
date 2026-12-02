import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useMentorInvitations } from "@/features/invitations/hooks/useMentorInvitations";

// Giao diện tạm. Toàn bộ logic nằm trong useMentorInvitations.
export default function MentorInvitationsPage() {
  const page = useMentorInvitations();
  return <PagePlaceholder title="Invitations" hook="useMentorInvitations" data={page} />;
}
