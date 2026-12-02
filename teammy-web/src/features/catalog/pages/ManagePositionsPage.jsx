import PagePlaceholder from "@/shared/components/PagePlaceholder";
import { useManagePositions } from "@/features/catalog/hooks/useManagePositions";

// Giao diện tạm. Toàn bộ logic nằm trong useManagePositions.
export default function ManagePositionsPage() {
  const page = useManagePositions();
  return <PagePlaceholder title="Manage Positions" hook="useManagePositions" data={page} />;
}
