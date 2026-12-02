import { Link } from "react-router-dom";
import { Check } from "lucide-react";

// Các bước tiếp theo sau khi tạo nhóm (chỉ trưởng nhóm, nhóm chưa kích hoạt).
// Thứ tự theo quy trình: đủ thành viên → có đề tài → mentor nhận hướng dẫn → xác nhận nhóm.

const LINK = "btn-outline px-3.5 py-1.5 text-sm";
const PRIMARY = "btn-primary px-3.5 py-1.5 text-sm";

export default function GroupChecklist({ page, memberCount, onInvite }) {
  const { group } = page;
  const hasTopic = Boolean(group.topicId);
  const hasMentor = group.mentors.length > 0;
  const isFull = memberCount >= group.maxMembers;

  const steps = [
    {
      title: "Mời đủ thành viên",
      text: `Nhóm đang có ${memberCount}/${group.maxMembers} người. Mời bạn bè qua email.`,
      done: isFull,
      action: (
        <button type="button" onClick={onInvite} className={PRIMARY}>
          Mời thành viên
        </button>
      ),
    },
    {
      title: "Tuyển thêm trên diễn đàn",
      text: "Đăng bài tuyển để sinh viên phù hợp ứng tuyển vào nhóm.",
      done: isFull,
      optional: true,
      action: (
        <Link to="/forum" className={LINK}>
          Đăng bài tuyển
        </Link>
      ),
    },
    {
      title: "Chọn đề tài",
      text: hasTopic ? `Đề tài: ${group.topicName}` : "Chọn đề tài trong kho đề tài của học kỳ và gửi lời mời mentor.",
      done: hasTopic,
      action: (
        <Link to="/discover" className={LINK}>
          Xem đề tài
        </Link>
      ),
    },
    {
      title: "Mentor nhận hướng dẫn",
      text: hasMentor ? `Mentor: ${group.mentors[0].displayName || group.mentors[0].name || group.mentors[0].email}` : "Chờ mentor của đề tài chấp nhận lời mời.",
      done: hasMentor,
    },
    {
      title: "Xác nhận nhóm",
      text: "Khóa nhóm cho học kỳ khi đã có đề tài và mentor. Sau bước này nhóm bắt đầu làm đồ án.",
      done: false,
      action: page.activation.canActivateGroup && (
        <button type="button" disabled={!hasTopic || !hasMentor} onClick={page.activation.handleActivateGroup} className={PRIMARY}>
          Xác nhận nhóm
        </button>
      ),
    },
  ];

  const doneCount = steps.filter((s) => s.done && !s.optional).length;
  const required = steps.filter((s) => !s.optional).length;
  // Bước hiện tại: bước bắt buộc đầu tiên chưa xong.
  const currentIndex = steps.findIndex((s) => !s.done && !s.optional);

  return (
    <section className="rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Bắt đầu với nhóm của bạn</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Hoàn thành {doneCount}/{required} bước để nhóm sẵn sàng làm đồ án.
          </p>
        </div>
        <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${(doneCount / required) * 100}%` }} />
        </div>
      </div>

      <ol>
        {steps.map((step, i) => {
          const current = i === currentIndex;
          return (
            <li key={step.title} className={`flex gap-4 px-6 py-4 ${current ? "bg-stone-50 dark:bg-slate-950/50" : ""}`}>
              {/* Cột số thứ tự + đường nối */}
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold ${
                    step.done
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : current
                        ? "border-slate-900 text-slate-900 dark:border-white dark:text-white"
                        : "border-slate-300 text-slate-400 dark:border-slate-700 dark:text-slate-500"
                  }`}
                >
                  {step.done ? <Check size={16} strokeWidth={3} /> : i + 1}
                </span>
                {i < steps.length - 1 && <span className="mt-1 w-px flex-1 bg-slate-200 dark:bg-slate-800" />}
              </div>

              <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-3 pb-1">
                <div className="min-w-0">
                  <p className={`font-medium ${step.done ? "text-slate-400 line-through dark:text-slate-500" : "text-slate-900 dark:text-slate-100"}`}>
                    {step.title}
                    {step.optional && <span className="ml-2 text-xs font-normal text-slate-400">(không bắt buộc)</span>}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{step.text}</p>
                </div>
                {!step.done && step.action && <div className="shrink-0">{step.action}</div>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
