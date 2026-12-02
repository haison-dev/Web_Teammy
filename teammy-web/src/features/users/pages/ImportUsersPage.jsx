import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useUserImport } from "@/features/users/hooks/useUserImport";

// Giao diện tạm. Toàn bộ logic nằm trong useUserImport.
export default function ImportUsersPage() {
  const page = useUserImport();
  return <PagePlaceholder title="Import Users" hook="useUserImport" data={page} />;
}
