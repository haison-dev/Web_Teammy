import PagePlaceholder from "@/shared/components/PagePlaceholder";
import LoadingState from "@/shared/components/LoadingState";
import { useProfilePage, useProfileGroups, useProfilePosts } from "@/features/profile/hooks/useProfilePage";
import { useProfileSettings } from "@/features/profile/hooks/useProfileSettings";

// Giao diện tạm. Logic: useProfilePage, useProfileGroups, useProfilePosts, useProfileSettings.
export default function ProfilePage() {
  const page = useProfilePage();
  const groups = useProfileGroups(page.isOwnProfile ? page.profile.userId : null);
  const posts = useProfilePosts(page.profile.userId);
  const settings = useProfileSettings({ profile: page.profile, onUpdate: page.applyUpdate });
  if (page.loading) return <LoadingState message="Preparing your profile..." />;

  return (
    <PagePlaceholder title={`Profile — ${page.profile.name}`} hook="useProfilePage" data={page}>
      <PagePlaceholder title="Groups" hook="useProfileGroups" data={groups} />
      <PagePlaceholder title="Posts" hook="useProfilePosts" data={posts} />
      {page.isOwnProfile && <PagePlaceholder title="Settings" hook="useProfileSettings" data={settings} />}
    </PagePlaceholder>
  );
}
