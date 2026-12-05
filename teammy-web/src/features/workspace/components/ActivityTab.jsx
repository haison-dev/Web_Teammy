import dayjs from "dayjs";
import { History } from "lucide-react";
import { useGroupActivity } from "@/features/workspace/hooks/useGroupActivity";
import { describeActivity } from "@/features/groups/utils/activityText";
import { Avatar, EmptyState } from "@/features/workspace/components/WorkspaceBits";

// Nhật ký hoạt động của nhóm: ai làm gì và khi nào, cập nhật theo thời gian thực. Logic: useGroupActivity.

const formatTime = (value) => {
  const time = value ? dayjs(value) : null;
  return time?.isValid() ? time.format("HH:mm DD/MM/YYYY") : "";
};

export default function ActivityTab({ page }) {
  const feed = useGroupActivity({ groupId: page.groupId });

  return (
    <section className="card-raised overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line p-4">
        <span className="icon-tile h-9 w-9 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          <History size={18} />
        </span>
        <h2 className="font-display text-lg font-bold text-ink">Nhật ký hoạt động</h2>
      </div>

      {feed.loading ? (
        <p className="px-6 py-14 text-center text-sm text-ink-faint">Đang tải nhật ký...</p>
      ) : feed.error && feed.items.length === 0 ? (
        <p className="px-6 py-14 text-center text-sm text-rose-600">{feed.error}</p>
      ) : feed.items.length === 0 ? (
        <EmptyState icon={<History size={22} />} title="Chưa có hoạt động">
          Các thao tác của nhóm sẽ hiện ở đây ngay khi có người thực hiện.
        </EmptyState>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {feed.items.map((item) => (
              <li key={item.activityId} className="flex items-start gap-3 px-5 py-3.5">
                <Avatar name={item.actorDisplayName || "?"} />
                <div className="min-w-0">
                  <p className="text-sm text-ink">{describeActivity(item)}</p>
                  <p className="mt-0.5 text-xs text-ink-faint">{formatTime(item.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
          {feed.hasMore && (
            <div className="border-t border-line p-3 text-center">
              <button type="button" disabled={feed.loadingMore} onClick={feed.loadMore} className="btn-ghost px-4 py-2 text-sm">
                {feed.loadingMore ? "Đang tải..." : "Xem thêm"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
