import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useManageMajors } from "@/features/catalog/hooks/useManageMajors";

// Giao diện tạm. Toàn bộ logic nằm trong useManageMajors.
export default function ManageMajorsPage() {
  const page = useManageMajors();
  return <PagePlaceholder title="Manage Majors" hook="useManageMajors" data={page} />;
}
