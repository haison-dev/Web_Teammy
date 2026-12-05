import { useQuery } from "@tanstack/react-query";
import { meetingQueries } from "@/features/meetings/api/meetingQueries";

const NONE = [];

/**
 * Lịch hẹn sắp tới của người dùng. groupId: chỉ lấy lịch của một nhóm (trang chi tiết nhóm).
 * Tự làm mới mỗi phút để đếm ngược và việc mentor xác nhận cập nhật mà không cần tải lại trang.
 */
export const useUpcomingMeetings = ({ groupId, limit = 3 } = {}) => {
  const { data } = useQuery({ ...meetingQueries.upcoming(), refetchInterval: 60_000 });
  const all = (data ?? NONE).filter((m) => !groupId || m.groupId === groupId);
  return { meetings: all.slice(0, limit), total: all.length };
};
