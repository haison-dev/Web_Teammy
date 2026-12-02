import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useModeratorAnnouncements } from "@/features/announcements/hooks/useModeratorAnnouncements";

// Giao diện tạm. Toàn bộ logic nằm trong useModeratorAnnouncements.
export default function ModeratorAnnouncementsPage() {
  const page = useModeratorAnnouncements();
  return <PagePlaceholder title="Announcements" hook="useModeratorAnnouncements" data={page} />;
}
