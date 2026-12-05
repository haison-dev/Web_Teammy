import Avatar from "@/shared/components/Avatar";
import { useGroupActivity } from "@/features/workspace/hooks/useGroupActivity";
import { describeActivity } from "@/features/groups/utils/activityText";
import { timeAgoFrom } from "@/shared/utils/formatUtils";

// "Hoạt động gần đây" ở trang nhóm: vài mục mới nhất của nhật ký hoạt động (cùng nguồn với tab Hoạt động của workspace),
// tự thêm mục mới theo thời gian thực. Chỉ thành viên và mentor của nhóm xem được.
export default function RecentGroupActivity({ groupId, limit = 5, emptyText = "Nhóm chưa có hoạt động nào." }) {
  const feed = useGroupActivity({ groupId, pageSize: limit });
  const items = feed.items.slice(0, limit);

  if (feed.loading) {
    return (
      <div className="mt-3 space-y-2" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="block h-4 animate-pulse rounded-full bg-sunken" style={{ width: `${80 - i * 15}%` }} />
        ))}
      </div>
    );
  }
  if (feed.error && items.length === 0) return <p className="mt-3 text-sm text-ink-faint">Không tải được hoạt động của nhóm.</p>;
  if (items.length === 0) return <p className="mt-3 text-sm text-ink-faint">{emptyText}</p>;

  return (
    <ul className="mt-2 divide-y divide-line">
      {items.map((item) => (
        <li key={item.activityId} className="flex items-start gap-3 py-3 text-sm">
          <Avatar name={item.actorDisplayName || "?"} size="sm" />
          <span className="min-w-0 flex-1 text-ink">{describeActivity(item)}</span>
          <span className="shrink-0 text-xs text-ink-faint">{timeAgoFrom(item.createdAt)}</span>
        </li>
      ))}
    </ul>
  );
}
