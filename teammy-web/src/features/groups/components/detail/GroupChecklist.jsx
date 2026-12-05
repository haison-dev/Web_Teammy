import { Link } from "react-router-dom";
import { BookOpen, ChevronDown, GraduationCap, Megaphone, ShieldCheck, UserPlus } from "lucide-react";
import { useActivationMinimum } from "@/features/groups/hooks/useActivationMinimum";
import JourneyTrack from "@/features/groups/components/JourneyTrack";
import { getGroupJourney } from "@/features/groups/utils/groupJourney";
import { GuideButton, GuidePanel } from "@/shared/components/ui/Guide";
import { useGuide } from "@/shared/hooks/useGuide";
import { usePersistentToggle } from "@/shared/hooks/usePersistentToggle";
import { GUIDES } from "@/shared/constants/guides";

// Lộ trình của nhóm chưa kích hoạt (chỉ trưởng nhóm): thanh lộ trình và các việc còn lại, mỗi việc có nút làm ngay.
// Điều kiện xác nhận khớp backend: đạt sĩ số tối thiểu, có đề tài, mentor đã nhận.

export default function GroupChecklist({ page, memberCount, onInvite }) {
  const { group } = page;
  const guide = useGuide();
  const [expanded, toggleExpanded] = usePersistentToggle("teammy.groupJourney.expanded", true);
  const hasTopic = Boolean(group.topicId);
  const hasMentor = group.mentors.length > 0;
  const minMembers = useActivationMinimum(group.maxMembers, group.semesterId);
  const enough = memberCount >= minMembers;
  const isFull = memberCount >= group.maxMembers;
  const journey = getGroupJourney({ status: group.status, members: memberCount, maxMembers: group.maxMembers, minMembers, hasTopic, hasMentor });
  const mentorName = hasMentor ? group.mentors[0].displayName || group.mentors[0].name || group.mentors[0].email : "";

  const tasks = [
    {
      key: "members",
      Icon: UserPlus,
      title: "Mời đủ thành viên",
      text: `Nhóm đang có ${memberCount}/${group.maxMembers} người, cần ít nhất ${minMembers} để xác nhận. Mời bạn bè qua email.`,
      done: enough,
      action: (
        <button type="button" onClick={onInvite} className="btn-primary px-4 py-2 text-sm">
          Mời thành viên
        </button>
      ),
    },
    {
      key: "post",
      Icon: Megaphone,
      title: "Tuyển thêm trên diễn đàn",
      text: "Không bắt buộc. Đăng bài tuyển để sinh viên phù hợp ứng tuyển vào nhóm.",
      done: isFull,
      action: (
        <Link to="/forum" className="btn-outline px-4 py-2 text-sm">
          Đăng bài tuyển
        </Link>
      ),
    },
    {
      key: "topic",
      Icon: BookOpen,
      title: "Chọn đề tài",
      text: hasTopic ? `Đề tài: ${group.topicName}` : "Chọn đề tài trong kho của học kỳ; lời mời sẽ gửi tới mentor phụ trách.",
      done: hasTopic,
      action: (
        <Link to="/discover" className="btn-outline px-4 py-2 text-sm">
          Xem đề tài
        </Link>
      ),
    },
    {
      key: "mentor",
      Icon: GraduationCap,
      title: "Mentor nhận hướng dẫn",
      text: hasMentor ? `Mentor: ${mentorName}` : "Chờ mentor của đề tài chấp nhận lời mời.",
      done: hasMentor,
    },
    {
      key: "confirm",
      Icon: ShieldCheck,
      title: "Xác nhận nhóm",
      text: "Khóa nhóm cho học kỳ khi đủ thành viên, có đề tài và mentor. Sau bước này không đổi thành viên được nữa.",
      done: false,
      action: page.activation.canActivateGroup && (
        <button type="button" disabled={!hasTopic || !hasMentor || !enough} onClick={page.activation.handleActivateGroup} className="btn-primary px-4 py-2 text-sm">
          Xác nhận nhóm
        </button>
      ),
    },
  ];
  const remaining = tasks.filter((t) => !t.done);

  return (
    <section className={`card-raised ${expanded ? "p-6 sm:p-7" : "px-6 py-4 sm:px-7"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-ink">Lộ trình của nhóm</h2>
          {expanded && <p className="mt-0.5 text-sm text-ink-soft">Hoàn thành các bước để nhóm được xác nhận và bắt đầu làm đồ án.</p>}
        </div>
        <div className="flex items-center gap-2">
          {expanded && <GuideButton guide={guide} />}
          <button
            type="button"
            onClick={toggleExpanded}
            aria-expanded={expanded}
            aria-label={expanded ? "Thu gọn lộ trình" : "Mở rộng lộ trình"}
            title={expanded ? "Thu gọn" : "Mở rộng"}
            className="btn-icon size-9"
          >
            <ChevronDown size={18} className={`transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {expanded ? (
        <>
          <GuidePanel guide={guide} content={GUIDES.groupJourney} className={guide.open ? "mt-4" : ""} />

          <div className="mt-6 rounded-3xl bg-sunken px-3 pb-4 pt-5">
            <JourneyTrack journey={journey} />
          </div>

          <TaskList tasks={remaining} />
        </>
      ) : (
        <JourneyTrack journey={journey} className="mt-3" />
      )}
    </section>
  );
}

/** Các việc còn lại của lộ trình, mỗi việc có nút làm ngay. */
function TaskList({ tasks }) {
  return (
    <ul className="mt-5 divide-y divide-line">
      {tasks.map((task) => (
        <li key={task.key} className="flex flex-wrap items-center gap-4 py-4">
          <span className="icon-tile h-10 w-10 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <task.Icon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">{task.title}</p>
            <p className="text-sm leading-6 text-ink-soft">{task.text}</p>
          </div>
          {task.action && <div className="shrink-0">{task.action}</div>}
        </li>
      ))}
    </ul>
  );
}
