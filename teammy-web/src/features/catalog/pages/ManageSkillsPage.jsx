import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useManageSkills } from "@/features/catalog/hooks/useManageSkills";

// Giao diện tạm. Toàn bộ logic nằm trong useManageSkills.
export default function ManageSkillsPage() {
  const page = useManageSkills();
  return <PagePlaceholder title="Manage Skills" hook="useManageSkills" data={page} />;
}
