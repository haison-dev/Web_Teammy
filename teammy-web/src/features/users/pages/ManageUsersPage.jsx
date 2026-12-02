import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useManageUsers } from "@/features/users/hooks/useManageUsers";

// Giao diện tạm. Toàn bộ logic nằm trong useManageUsers.
export default function ManageUsersPage() {
  const page = useManageUsers();
  return <PagePlaceholder title="Manage Users" hook="useManageUsers" data={page} />;
}
