import { BadgeCheck, CalendarDays, Check, Flag } from "lucide-react";

// Hình minh họa giao diện Teammy cho trang giới thiệu, dựng bằng Tailwind + SVG (không dùng ảnh, không đổ bóng).
// Dữ liệu chỉ để minh họa. Chuyển động đều tắt khi người dùng bật "giảm chuyển động".

/** Nền giấy kẻ ô kiểu vở ghi chép. */
const GRID_PAPER =
  "bg-[linear-gradient(to_right,rgb(226_232_240)_1px,transparent_1px),linear-gradient(to_bottom,rgb(226_232_240)_1px,transparent_1px)] bg-[size:28px_28px] dark:bg-[linear-gradient(to_right,rgb(30_41_59)_1px,transparent_1px),linear-gradient(to_bottom,rgb(30_41_59)_1px,transparent_1px)]";

function Avatar({ initials, className = "bg-brand-100 dark:bg-brand-500 text-brand-700 dark:text-brand-300", size = "h-8 w-8" }) {
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-2 ring-surface ${className}`}>
      {initials}
    </span>
  );
}

function Chip({ children, className = "border-line text-ink-soft dark:text-ink-faint" }) {
  return <span className={`rounded-full border px-2.5 py-0.5 text-xs ${className}`}>{children}</span>;
}

/** Khung cửa sổ trình duyệt bao quanh mỗi hình minh họa. */
function Frame({ title, children, className = "" }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-line-strong bg-surface ${className}`}>
      <div className="flex items-center gap-2 border-b border-line bg-stone-100 px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="ml-3 truncate text-xs text-ink-faint dark:text-ink-faint">{title}</span>
      </div>
      {children}
    </div>
  );
}

/** Vòng tiến độ (SVG). */
function ProgressRing({ value, size = 64 }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="6" className="stroke-line" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        className="stroke-brand-500"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value / 100)}
        transform="rotate(-90 32 32)"
      />
      <text x="32" y="36.5" textAnchor="middle" fontSize="13" fontWeight="700" className="fill-ink">
        {value}%
      </text>
    </svg>
  );
}

/** Mở đầu: bố cục nhiều lớp trên nền giấy kẻ ô: bài tuyển, tiến độ cột mốc, mentor duyệt, ứng viên mới, con dấu. */
export function HeroIllustration() {
  return (
    <div className="relative">
      {/* Nền giấy kẻ ô lệch ra sau */}
      <div className={`absolute -inset-6 rounded-2xl border border-line bg-surface ${GRID_PAPER}`} aria-hidden="true" />

      <div className="relative">
        <Frame title="teammy · Diễn đàn">
          <div className="space-y-5 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-brand-700 dark:text-brand-300">Nhóm đang tuyển</p>
                <h3 className="mt-1.5 text-lg font-semibold leading-snug text-ink">Hệ thống đặt lịch phòng khám</h3>
                <p className="mt-1 text-sm text-ink-faint dark:text-ink-faint">Software Engineering · Học kỳ Fall</p>
              </div>
              <span className="shrink-0 rounded-md bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">Còn 2 vị trí</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <Chip className="border border-brand-200 dark:border-brand-400 bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300">Frontend Developer</Chip>
              <Chip className="border border-brand-200 dark:border-brand-400 bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300">QA / Tester</Chip>
            </div>

            <div className="flex flex-wrap gap-2">
              {["react", "typescript", "tailwind", "jest"].map((s) => (
                <Chip key={s}>{s}</Chip>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-line pt-5">
              <div className="flex -space-x-2">
                <Avatar initials="HS" />
                <Avatar initials="MT" className="bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-300" />
                <Avatar initials="QA" className="bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200" />
              </div>
              <span className="btn-primary px-3.5 py-1.5 text-xs">Ứng tuyển</span>
            </div>
          </div>
        </Frame>

        {/* Tiến độ cột mốc, góc trên phải */}
        <div className="absolute -right-8 -top-10 hidden items-center gap-3 rounded-xl border border-line-strong bg-surface p-3 pr-5 lg:flex">
          <ProgressRing value={72} size={56} />
          <div>
            <p className="text-xs text-ink-faint dark:text-ink-faint">Cột mốc 2</p>
            <p className="text-sm font-semibold text-ink">Bản thử nghiệm</p>
          </div>
        </div>

        {/* Ứng viên mới, góc dưới trái */}
        <div className="absolute -bottom-10 -left-8 hidden w-64 rounded-xl border border-line-strong bg-surface p-4 sm:block">
          <div className="flex items-center gap-3">
            <span className="relative">
              <Avatar initials="LA" className="bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200" />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500 ring-2 ring-surface motion-reduce:animate-none" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">Lan Anh vừa ứng tuyển</p>
              <p className="text-xs text-ink-faint dark:text-ink-faint">Frontend · 4/4 kỹ năng phù hợp</p>
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken">
            <div className="h-full w-4/5 rounded-full bg-emerald-600" />
          </div>
        </div>

        {/* Mentor duyệt, giữa bên phải */}
        <div className="absolute -right-10 bottom-16 hidden items-center gap-2.5 rounded-full border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950 py-2 pl-2 pr-4 lg:flex">
          <Avatar initials="TM" size="h-7 w-7" className="bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-200" />
          <span className="text-xs font-medium text-amber-900 dark:text-amber-200">Mentor đã nhận hướng dẫn</span>
          <BadgeCheck size={16} className="text-amber-700 dark:text-amber-400" />
        </div>
      </div>
    </div>
  );
}

const MILESTONES = [
  { label: "Đề xuất", done: true },
  { label: "Đặc tả", done: true },
  { label: "Thử nghiệm", current: true },
  { label: "Bảo vệ" },
];

const COLUMNS = [
  {
    title: "Cần làm",
    dot: "bg-ink-faint",
    tasks: [
      { title: "Thiết kế CSDL lịch hẹn", tag: "backend", tagClass: "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300", who: "HS" },
      { title: "Viết test API đặt lịch", tag: "qa", tagClass: "bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300", who: "QA" },
    ],
  },
  {
    title: "Đang làm",
    dot: "bg-amber-500",
    tasks: [
      { title: "Màn hình chọn bác sĩ", tag: "frontend", tagClass: "bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300", progress: "w-2/3", who: "LA" },
      { title: "Gửi email nhắc lịch", tag: "backend", tagClass: "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300", progress: "w-1/3", who: "MT" },
    ],
  },
  {
    title: "Hoàn thành",
    dot: "bg-emerald-600",
    tasks: [
      { title: "Đăng nhập bằng email", tag: "backend", tagClass: "bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300", done: true, who: "HS" },
      { title: "Bố cục trang chủ", tag: "frontend", tagClass: "bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300", done: true, who: "LA" },
    ],
  },
];

const AVATAR_COLORS = {
  HS: "bg-brand-100 dark:bg-brand-500 text-brand-700 dark:text-brand-300",
  QA: "bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200",
  LA: "bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200",
  MT: "bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-300",
};

/** Không gian làm việc: dòng thời gian cột mốc và bảng Kanban. */
export function BoardIllustration() {
  return (
    <Frame title="teammy · Không gian làm việc">
      {/* Dòng thời gian cột mốc */}
      <div className="border-b border-line px-5 py-4">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-semibold text-ink">
            <Flag size={14} className="text-brand-700 dark:text-brand-300" /> Cột mốc của nhóm
          </span>
          <span className="flex items-center gap-1.5 text-ink-faint dark:text-ink-faint">
            <CalendarDays size={14} /> còn 12 ngày
          </span>
        </div>
        <ol className="mt-4 grid grid-cols-4">
          {MILESTONES.map((m, i) => (
            <li key={m.label} className="relative flex flex-col items-center">
              {i > 0 && (
                <span className={`absolute right-1/2 top-2.5 h-0.5 w-full ${m.done || m.current ? "bg-brand-500" : "bg-sunken"}`} />
              )}
              <span
                className={`relative flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                  m.done ? "border-brand-400 bg-brand-500 text-white" : m.current ? "border-brand-400 bg-surface" : "border-line-strong bg-surface"
                }`}
              >
                {m.done && <Check size={11} strokeWidth={3} />}
                {m.current && <span className="h-2 w-2 animate-pulse rounded-full bg-brand-500 motion-reduce:animate-none" />}
              </span>
              <span className={`mt-2 text-[11px] ${m.current ? "font-semibold text-ink" : "text-ink-faint"}`}>{m.label}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-4 bg-sunken p-5 sm:grid-cols-3">
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-ink-faint dark:text-ink-faint">
              <span className={`h-2 w-2 rounded-full ${col.dot}`} />
              {col.title}
              <span className="ml-auto text-ink-faint dark:text-ink-faint">{col.tasks.length}</span>
            </p>
            <div className="space-y-3">
              {col.tasks.map((task) => (
                <div key={task.title} className="rounded-lg border border-line bg-surface p-3">
                  <p className={`text-sm leading-snug ${task.done ? "text-ink-faint line-through" : "text-ink"}`}>{task.title}</p>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${task.tagClass}`}>{task.tag}</span>
                    <Avatar initials={task.who} size="h-6 w-6" className={`text-[10px] ${AVATAR_COLORS[task.who]}`} />
                  </div>
                  {task.progress && (
                    <div className="mt-3 h-1 overflow-hidden rounded-full bg-sunken">
                      <div className={`h-full rounded-full bg-amber-500 ${task.progress}`} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

/** Nhắn tin và phản hồi của mentor, kèm chỉ báo đang soạn tin. */
export function ChatIllustration() {
  return (
    <div className="relative">
      <div className={`absolute -inset-6 rounded-2xl border border-line bg-surface ${GRID_PAPER}`} aria-hidden="true" />
      <Frame title="teammy · Nhắn tin · Nhóm Đặt lịch" className="relative">
        <div className="space-y-4 p-5">
          <div className="flex items-end gap-2.5">
            <Avatar initials="TM" className="bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-300" />
            <div className="max-w-[80%] rounded-2xl rounded-bl-sm bg-stone-100 px-4 py-2.5 text-sm leading-relaxed text-ink-soft dark:text-ink-faint">
              Nhóm cập nhật sơ đồ use case trước buổi review thứ Năm nhé.
            </div>
          </div>
          <div className="flex justify-end">
            <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-brand-500 px-4 py-2.5 text-sm leading-relaxed text-white">
              Dạ, em đã đẩy bản mới lên backlog ạ.
            </div>
          </div>
          <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950 px-4 py-3">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-amber-800 dark:text-amber-300">
              <BadgeCheck size={14} /> Phản hồi của mentor
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft dark:text-ink-faint">Phần đặc tả rõ ràng. Cần bổ sung luồng huỷ lịch hẹn.</p>
          </div>
          <div className="flex items-center gap-2.5">
            <Avatar initials="LA" size="h-7 w-7" className="bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-200" />
            <span className="flex gap-1 rounded-full bg-stone-100 px-3 py-2.5">
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  style={{ animationDelay: `${delay}ms` }}
                  className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-faint motion-reduce:animate-none"
                />
              ))}
            </span>
            <span className="text-xs text-ink-faint dark:text-ink-faint">Lan Anh đang soạn tin…</span>
          </div>
        </div>
      </Frame>
    </div>
  );
}
