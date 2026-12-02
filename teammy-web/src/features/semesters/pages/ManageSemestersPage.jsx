import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useManageSemesters } from "@/features/semesters/hooks/useManageSemesters";

// Giao diện tạm. Toàn bộ logic nằm trong useManageSemesters.
export default function ManageSemestersPage() {
  const page = useManageSemesters();
  return <PagePlaceholder title="Manage Semesters" hook="useManageSemesters" data={page} />;
}
