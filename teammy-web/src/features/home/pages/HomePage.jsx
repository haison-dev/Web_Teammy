import PagePlaceholder from "@/shared/components/PagePlaceholder";
import CompleteProfileForm from "@/features/profile/components/CompleteProfileForm";
import { useHomePage } from "@/features/home/hooks/useHomePage";

// Giao diện tạm. Logic: useHomePage; nội dung giới thiệu cũ nằm trong lịch sử git.
export default function HomePage() {
  const page = useHomePage();
  return (
    <>
      <PagePlaceholder title="Teammy" hook="useHomePage" data={page} />
      <CompleteProfileForm
        open={page.showCompleteProfile}
        profileData={page.userInfo}
        onComplete={page.handleProfileComplete}
        onClose={page.closeCompleteProfile}
      />
    </>
  );
}
